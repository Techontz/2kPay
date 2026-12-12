# 2kPay on AWS

Sandbox launch in **Cape Town (af-south-1)**: public site, sign-up, dashboard and sandbox payments.
Live payments stay off until provider agreements exist. No demo accounts or demo data are created.

```
Internet ─HTTPS─► CloudFront ─► Load balancer ─┬─ /v1/*, /callbacks/* ─► api (Laravel)
                       │                        └─ everything else ─────► web (Next.js) ─/api/*─► api
                       └─ /storage/* ─► S3 (logos)
api + worker/scheduler ─► RDS Postgres 17 (private, encrypted, 7-day backups) · S3 (KYC documents, private)
```

| Piece | Size | Notes |
|---|---|---|
| web, api | Fargate ARM 0.5 vCPU / 1 GB, 1 task each, autoscale to 4 at 60% CPU | api runs migrations on start (locked, idempotent) |
| worker + scheduler | Fargate 0.25 vCPU / 0.5 GB, 1 task | webhook deliveries, payment expiry every minute |
| database | RDS Postgres 17, db.t4g.micro, 20 GB (grows to 100 GB) | single AZ; switch `multiAz` on before live payments |
| secrets | Secrets Manager: APP_KEY, sandbox signing secret, DB credentials, Claude API key | never in images or git |

Rough cost: **US$90–150 / month** (load balancer, 3 tasks, small database, CloudFront, logs, public IPs).

## First deploy (you run these; Claude cannot sign in to your AWS account)

1. In the AWS console, enable **Africa (Cape Town)**: Account → AWS Regions → Enable. It takes a few minutes.
2. Install the **AWS CLI v2** and sign in: `aws configure sso` (recommended) or `aws configure`.
3. Install and start **Docker Desktop** (images are built on your Mac for ARM).
4. Deploy:
   ```bash
   cd infra
   ./deploy.sh
   ```
   The first run takes about 20–30 minutes (CloudFront and the database are the slow parts).
   It prints the site address, e.g. `https://d1234abcd.cloudfront.net`.

## After the first deploy

**Connect the Ask AI assistant** (until then it shows "not connected yet" with your contact links). The commands below use `jq` (`brew install jq`):
```bash
aws secretsmanager put-secret-value --region af-south-1 \
  --secret-id "$(jq -r '.TwoKPay.AnthropicSecretArn' outputs.json)" --secret-string 'YOUR_CLAUDE_API_KEY'
aws ecs update-service --region af-south-1 --cluster "$(jq -r '.TwoKPay.ClusterName' outputs.json)" \
  --service "$(aws ecs list-services --region af-south-1 --cluster "$(jq -r '.TwoKPay.ClusterName' outputs.json)" --query 'serviceArns[?contains(@, `WebService`)]|[0]' --output text)" \
  --force-new-deployment
```

**Create the first staff (admin) account:** register on the site, then run (needs the
[Session Manager plugin](https://docs.aws.amazon.com/systems-manager/latest/userguide/session-manager-working-with-install-plugin.html)):
```bash
CLUSTER=$(jq -r '.TwoKPay.ClusterName' outputs.json)
TASK=$(aws ecs list-tasks --region af-south-1 --cluster "$CLUSTER" --service-name "$(jq -r '.TwoKPay.ApiServiceName' outputs.json)" --query 'taskArns[0]' --output text)
aws ecs execute-command --region af-south-1 --cluster "$CLUSTER" --task "$TASK" --container api --interactive \
  --command "php artisan twok:staff you@example.com"
```
The same way: `php artisan twok:institution register` registers TAIFA and prints its sandbox key once
(in your terminal only; do not paste it anywhere else).

## Updating

Run `./deploy.sh` again. New images are built and rolled out with zero downtime; a failed rollout rolls back
automatically. Database changes run as migrations when the new api task starts.

## Things to do before live payments

* Custom domain (2kpay.co.tz) with an ACM certificate on CloudFront, and api/dashboard hostnames.
* `multiAz: true` on the database, 2+ api and web tasks, AWS WAF on CloudFront, alarms on 5xx and queue age.
* A real mail provider (`MAIL_MAILER` is `log` today).
* Provider credentials in Secrets Manager per contracted method, and `live_enabled` only after certification.

## Rollback / removal

* Bad release: `./deploy.sh` with the previous commit checked out (or let the ECS circuit breaker roll back).
* Remove everything: `npx cdk destroy`. The database is kept as a final snapshot and both S3 buckets are retained
  (deletion protection is on); delete them by hand only if you are sure.
