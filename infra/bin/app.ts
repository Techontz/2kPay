#!/usr/bin/env node
import { App } from "aws-cdk-lib";
import { TwoKPayStack } from "../lib/twokpay-stack";

const app = new App();
const originVerifyToken = app.node.tryGetContext("originVerifyToken") as string | undefined;
if (!originVerifyToken || originVerifyToken.length < 32) {
  throw new Error("Missing originVerifyToken in cdk.context.json. Run ./deploy.sh (it creates one) or: npx cdk deploy -c originVerifyToken=$(openssl rand -hex 32)");
}

new TwoKPayStack(app, "TwoKPay", {
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: "af-south-1" },
  description: "2kPay payment gateway: sandbox launch (web, API, worker, Postgres, CDN)",
  originVerifyToken,
  tags: { project: "2kpay", environment: "sandbox" },
});
