import * as path from "node:path";
import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from "aws-cdk-lib";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as ecrAssets from "aws-cdk-lib/aws-ecr-assets";
import * as ecs from "aws-cdk-lib/aws-ecs";
import * as elbv2 from "aws-cdk-lib/aws-elasticloadbalancingv2";
import * as logs from "aws-cdk-lib/aws-logs";
import * as rds from "aws-cdk-lib/aws-rds";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as secrets from "aws-cdk-lib/aws-secretsmanager";
import type { Construct } from "constructs";

/**
 * 2kPay on AWS (sandbox launch).
 *
 *   Internet ─HTTPS─► CloudFront ─HTTP + secret header─► ALB ─┬─ /v1/*, /callbacks/* ──► api  (Laravel, FrankenPHP)
 *                        │                                     └─ everything else ─────► web  (Next.js) ─/api/*─► api
 *                        └─ /storage/* ─► S3 (public assets, private bucket via OAC)
 *   api + worker ──► RDS Postgres 17 (isolated subnets, encrypted, 7-day backups) and S3 (private KYC documents)
 *
 * No NAT gateway: tasks run in public subnets with public IPs (for ECR pulls and outbound calls) but accept traffic
 * only from the load balancer / each other. The load balancer only forwards requests that carry CloudFront's secret
 * origin header, so it cannot be used to bypass CloudFront.
 */
export interface TwoKPayProps extends StackProps {
  /** Random token shared by CloudFront and the load balancer (from cdk.context.json, created by deploy.sh). */
  originVerifyToken: string;
}

export class TwoKPayStack extends Stack {
  constructor(scope: Construct, id: string, props: TwoKPayProps) {
    super(scope, id, props);

    const repo = path.resolve(__dirname, "../..");
    const arm64 = { cpuArchitecture: ecs.CpuArchitecture.ARM64, operatingSystemFamily: ecs.OperatingSystemFamily.LINUX };

    /* ---------------- network ---------------- */
    const vpc = new ec2.Vpc(this, "Vpc", {
      maxAzs: 2,
      natGateways: 0,
      subnetConfiguration: [
        { name: "public", subnetType: ec2.SubnetType.PUBLIC, cidrMask: 24 },
        { name: "data", subnetType: ec2.SubnetType.PRIVATE_ISOLATED, cidrMask: 24 },
      ],
    });
    const sg = (name: string) => new ec2.SecurityGroup(this, `${name}Sg`, { vpc, description: `2kPay ${name}`, allowAllOutbound: true });
    const albSg = sg("Alb");
    const apiSg = sg("Api");
    const webSg = sg("Web");
    const workerSg = sg("Worker");
    const dbSg = sg("Db");
    albSg.addIngressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(80), "CloudFront (requests without the origin header get 403)");
    apiSg.addIngressRule(albSg, ec2.Port.tcp(8000), "load balancer");
    apiSg.addIngressRule(webSg, ec2.Port.tcp(8000), "Next.js /api proxy");
    webSg.addIngressRule(albSg, ec2.Port.tcp(3000), "load balancer");
    dbSg.addIngressRule(apiSg, ec2.Port.tcp(5432), "api");
    dbSg.addIngressRule(workerSg, ec2.Port.tcp(5432), "worker and scheduler");

    /* ---------------- data ---------------- */
    const db = new rds.DatabaseInstance(this, "Db", {
      engine: rds.DatabaseInstanceEngine.postgres({ version: rds.PostgresEngineVersion.VER_17 }),
      instanceType: ec2.InstanceType.of(ec2.InstanceClass.T4G, ec2.InstanceSize.MICRO),
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
      securityGroups: [dbSg],
      credentials: rds.Credentials.fromGeneratedSecret("twokpay"),
      databaseName: "twokpay",
      allocatedStorage: 20,
      maxAllocatedStorage: 100,
      storageEncrypted: true,
      backupRetention: Duration.days(7),
      deletionProtection: true,
      removalPolicy: RemovalPolicy.SNAPSHOT,
      publiclyAccessible: false,
      multiAz: false, // turn on before live payments (doubles the database cost)
    });

    const bucket = (id: string) =>
      new s3.Bucket(this, id, {
        blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
        encryption: s3.BucketEncryption.S3_MANAGED,
        enforceSSL: true,
        versioned: true,
        removalPolicy: RemovalPolicy.RETAIN,
      });
    const privateBucket = bucket("PrivateFiles"); // KYC / KYB documents
    const publicBucket = bucket("PublicAssets"); // logos, served by CloudFront under /storage/*

    const appKey = new secrets.Secret(this, "AppKey", {
      description: "2kPay Laravel APP_KEY",
      generateSecretString: { passwordLength: 32, excludePunctuation: true },
    });
    const sandboxSecret = new secrets.Secret(this, "SandboxProviderSecret", {
      description: "Signs sandbox provider callbacks",
      generateSecretString: { passwordLength: 48, excludePunctuation: true },
    });
    const anthropic = new secrets.Secret(this, "AnthropicApiKey", {
      description: "Claude API key for the Ask AI assistant. Replace the generated placeholder with a real key.",
      generateSecretString: { passwordLength: 32, excludePunctuation: true },
    });

    /* ---------------- containers ---------------- */
    const cluster = new ecs.Cluster(this, "Cluster", {
      vpc,
      containerInsightsV2: ecs.ContainerInsights.ENABLED,
      defaultCloudMapNamespace: { name: "2kpay.internal", useForServiceConnect: true },
    });

    const apiImage = new ecrAssets.DockerImageAsset(this, "ApiImage", {
      directory: path.join(repo, "backend"),
      platform: ecrAssets.Platform.LINUX_ARM64,
    });
    const webImage = new ecrAssets.DockerImageAsset(this, "WebImage", {
      directory: path.join(repo, "web"),
      platform: ecrAssets.Platform.LINUX_ARM64,
      buildArgs: { TWOK_API_ORIGIN: "http://api:8000" },
    });

    const logGroup = (name: string) =>
      new logs.LogGroup(this, `${name}Logs`, { retention: logs.RetentionDays.ONE_MONTH, removalPolicy: RemovalPolicy.DESTROY });

    /* ---------------- edge (created before the tasks so they know the public address) ---------------- */
    const alb = new elbv2.ApplicationLoadBalancer(this, "Alb", { vpc, internetFacing: true, securityGroup: albSg });
    const listener = alb.addListener("Http", {
      port: 80,
      open: false,
      defaultAction: elbv2.ListenerAction.fixedResponse(403, { contentType: "text/plain", messageBody: "Forbidden" }),
    });

    const albOrigin = new origins.LoadBalancerV2Origin(alb, {
      protocolPolicy: cloudfront.OriginProtocolPolicy.HTTP_ONLY,
      customHeaders: { "X-Origin-Verify": props.originVerifyToken },
      readTimeout: Duration.seconds(60),
    });
    const dynamic: cloudfront.BehaviorOptions = {
      origin: albOrigin,
      viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
      allowedMethods: cloudfront.AllowedMethods.ALLOW_ALL,
      cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
      originRequestPolicy: cloudfront.OriginRequestPolicy.ALL_VIEWER_AND_CLOUDFRONT_2022, // incl. CloudFront-Viewer-Address
    };
    const dist = new cloudfront.Distribution(this, "Cdn", {
      comment: "2kPay",
      defaultBehavior: dynamic,
      additionalBehaviors: {
        "/_next/static/*": { ...dynamic, allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD, cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED },
        "/storage/*": {
          origin: origins.S3BucketOrigin.withOriginAccessControl(publicBucket),
          viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
          cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
        },
      },
      priceClass: cloudfront.PriceClass.PRICE_CLASS_ALL, // includes African edge locations
      httpVersion: cloudfront.HttpVersion.HTTP2_AND_3,
    });
    const site = `https://${dist.distributionDomainName}`;

    /* ---------------- api (Laravel) ---------------- */
    const laravelEnv: Record<string, string> = {
      APP_NAME: "2kPay",
      APP_ENV: "production",
      APP_DEBUG: "false",
      APP_URL: `${site}/api`,
      TWOK_WEB_URL: site,
      PUBLIC_ASSETS_URL: site,
      PRIVATE_BUCKET: privateBucket.bucketName,
      PUBLIC_BUCKET: publicBucket.bucketName,
      AWS_DEFAULT_REGION: this.region,
      DB_CONNECTION: "pgsql",
      DB_SSLMODE: "require",
      CACHE_STORE: "database",
      SESSION_DRIVER: "database",
      QUEUE_CONNECTION: "database",
      LOG_CHANNEL: "stderr",
      MAIL_MAILER: "log",
      TWOK_BEHIND_CLOUDFRONT: "true",
      TWOK_STATS_COUNT_SANDBOX: "true",
    };
    const laravelSecrets = {
      APP_KEY: ecs.Secret.fromSecretsManager(appKey),
      TWOK_SANDBOX_PROVIDER_SECRET: ecs.Secret.fromSecretsManager(sandboxSecret),
      DB_HOST: ecs.Secret.fromSecretsManager(db.secret!, "host"),
      DB_PORT: ecs.Secret.fromSecretsManager(db.secret!, "port"),
      DB_DATABASE: ecs.Secret.fromSecretsManager(db.secret!, "dbname"),
      DB_USERNAME: ecs.Secret.fromSecretsManager(db.secret!, "username"),
      DB_PASSWORD: ecs.Secret.fromSecretsManager(db.secret!, "password"),
    };

    const apiTask = new ecs.FargateTaskDefinition(this, "ApiTask", { cpu: 512, memoryLimitMiB: 1024, runtimePlatform: arm64 });
    apiTask.addContainer("api", {
      image: ecs.ContainerImage.fromDockerImageAsset(apiImage),
      command: ["web"],
      portMappings: [{ containerPort: 8000, name: "api" }],
      environment: laravelEnv,
      secrets: laravelSecrets,
      logging: ecs.LogDrivers.awsLogs({ streamPrefix: "api", logGroup: logGroup("Api") }),
    });
    privateBucket.grantReadWrite(apiTask.taskRole);
    publicBucket.grantReadWrite(apiTask.taskRole);

    const apiService = new ecs.FargateService(this, "ApiService", {
      cluster,
      taskDefinition: apiTask,
      desiredCount: 1,
      assignPublicIp: true,
      vpcSubnets: { subnetType: ec2.SubnetType.PUBLIC },
      securityGroups: [apiSg],
      enableExecuteCommand: true, // for `artisan` admin commands (see infra/README.md)
      circuitBreaker: { rollback: true },
      minHealthyPercent: 100,
      maxHealthyPercent: 200,
      healthCheckGracePeriod: Duration.seconds(120),
      serviceConnectConfiguration: { services: [{ portMappingName: "api", dnsName: "api", port: 8000 }] },
    });

    /* ---------------- web (Next.js) ---------------- */
    const webTask = new ecs.FargateTaskDefinition(this, "WebTask", { cpu: 512, memoryLimitMiB: 1024, runtimePlatform: arm64 });
    webTask.addContainer("web", {
      image: ecs.ContainerImage.fromDockerImageAsset(webImage),
      portMappings: [{ containerPort: 3000, name: "web" }],
      environment: { TWOK_API_ORIGIN: "http://api:8000" },
      secrets: { ANTHROPIC_API_KEY: ecs.Secret.fromSecretsManager(anthropic) },
      logging: ecs.LogDrivers.awsLogs({ streamPrefix: "web", logGroup: logGroup("Web") }),
    });
    const webService = new ecs.FargateService(this, "WebService", {
      cluster,
      taskDefinition: webTask,
      desiredCount: 1,
      assignPublicIp: true,
      vpcSubnets: { subnetType: ec2.SubnetType.PUBLIC },
      securityGroups: [webSg],
      circuitBreaker: { rollback: true },
      minHealthyPercent: 100,
      maxHealthyPercent: 200,
      serviceConnectConfiguration: { namespace: cluster.defaultCloudMapNamespace!.namespaceName },
    });
    webService.node.addDependency(apiService);

    /* ---------------- worker (queue: webhooks) + scheduler (payment expiry) ---------------- */
    const workerTask = new ecs.FargateTaskDefinition(this, "WorkerTask", { cpu: 256, memoryLimitMiB: 512, runtimePlatform: arm64 });
    const workerLogs = logGroup("Worker");
    for (const role of ["worker", "scheduler"]) {
      workerTask.addContainer(role, {
        image: ecs.ContainerImage.fromDockerImageAsset(apiImage),
        command: [role],
        environment: laravelEnv,
        secrets: laravelSecrets,
        logging: ecs.LogDrivers.awsLogs({ streamPrefix: role, logGroup: workerLogs }),
      });
    }
    privateBucket.grantReadWrite(workerTask.taskRole);
    publicBucket.grantRead(workerTask.taskRole);
    const workerService = new ecs.FargateService(this, "WorkerService", {
      cluster,
      taskDefinition: workerTask,
      desiredCount: 1,
      assignPublicIp: true,
      vpcSubnets: { subnetType: ec2.SubnetType.PUBLIC },
      securityGroups: [workerSg],
      circuitBreaker: { rollback: true },
      minHealthyPercent: 0, // one copy at a time: never two schedulers
      maxHealthyPercent: 100,
    });
    workerService.node.addDependency(apiService); // api runs the migrations first

    /* ---------------- routing ---------------- */
    const verified = elbv2.ListenerCondition.httpHeader("X-Origin-Verify", [props.originVerifyToken]);
    const apiTg = new elbv2.ApplicationTargetGroup(this, "ApiTg", {
      vpc,
      port: 8000,
      protocol: elbv2.ApplicationProtocol.HTTP,
      targetType: elbv2.TargetType.IP,
      targets: [apiService.loadBalancerTarget({ containerName: "api", containerPort: 8000 })],
      healthCheck: { path: "/up", healthyHttpCodes: "200", interval: Duration.seconds(20) },
      deregistrationDelay: Duration.seconds(20),
    });
    const webTg = new elbv2.ApplicationTargetGroup(this, "WebTg", {
      vpc,
      port: 3000,
      protocol: elbv2.ApplicationProtocol.HTTP,
      targetType: elbv2.TargetType.IP,
      targets: [webService.loadBalancerTarget({ containerName: "web", containerPort: 3000 })],
      healthCheck: { path: "/login", healthyHttpCodes: "200", interval: Duration.seconds(20) },
      deregistrationDelay: Duration.seconds(20),
    });
    // Merchants' servers and payment providers talk to the API directly; everything else is the Next.js app.
    listener.addAction("Api", {
      priority: 10,
      conditions: [verified, elbv2.ListenerCondition.pathPatterns(["/v1/*", "/callbacks/*", "/up"])],
      action: elbv2.ListenerAction.forward([apiTg]),
    });
    listener.addAction("Web", { priority: 20, conditions: [verified], action: elbv2.ListenerAction.forward([webTg]) });

    for (const [svc, max] of [[apiService, 4], [webService, 4]] as const) {
      const scaling = svc.autoScaleTaskCount({ minCapacity: 1, maxCapacity: max });
      scaling.scaleOnCpuUtilization("Cpu", { targetUtilizationPercent: 60 });
    }

    /* ---------------- outputs ---------------- */
    new CfnOutput(this, "SiteUrl", { value: site, description: "Website and dashboard" });
    new CfnOutput(this, "ApiBaseUrl", { value: `${site}/v1`, description: "Public payments API base for merchants" });
    new CfnOutput(this, "ClusterName", { value: cluster.clusterName });
    new CfnOutput(this, "ApiServiceName", { value: apiService.serviceName });
    new CfnOutput(this, "AnthropicSecretArn", { value: anthropic.secretArn, description: "Put the Claude API key here" });
    new CfnOutput(this, "DatabaseSecretArn", { value: db.secret!.secretArn });
  }
}
