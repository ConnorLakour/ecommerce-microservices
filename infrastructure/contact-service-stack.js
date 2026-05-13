const { Stack, Duration, CfnOutput } = require("aws-cdk-lib");
const lambda      = require("aws-cdk-lib/aws-lambda");
const apigateway  = require("aws-cdk-lib/aws-apigateway");
const iam         = require("aws-cdk-lib/aws-iam");
const path        = require("path");

/**
 * ContactServiceStack
 *
 * Provisions:
 *   - Lambda function that sends email via SES
 *   - API Gateway POST /contact endpoint
 *   - IAM permission to call SES SendEmail
 */
class ContactServiceStack extends Stack {
  constructor(scope, id, props) {
    super(scope, id, props);

    const TO_EMAIL   = "lakour6@gmail.com";
    const FROM_EMAIL = "lakour6@gmail.com"; // must be verified in SES

    // ── Lambda ─────────────────────────────────────────────────────────────
    const contactFn = new lambda.Function(this, "SendContact", {
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: "src/sendContact.handler",
      functionName: "contact-service-send",
      description: "POST /contact — sends contact form email via SES",
      timeout: Duration.seconds(10),
      memorySize: 256,
      code: lambda.Code.fromAsset(
        path.join(__dirname, "../services/contact-service")
      ),
      environment: {
        TO_EMAIL,
        FROM_EMAIL,
        NODE_OPTIONS: "--enable-source-maps",
      },
    });

    // ── SES permission (least privilege — only SendEmail) ──────────────────
    contactFn.addToRolePolicy(new iam.PolicyStatement({
      actions: ["ses:SendEmail", "ses:SendRawEmail"],
      resources: ["*"],
    }));

    // ── API Gateway ────────────────────────────────────────────────────────
    const api = new apigateway.RestApi(this, "ContactApi", {
      restApiName: "contact-service",
      description: "Contact form API",
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: ["POST", "OPTIONS"],
        allowHeaders: ["Content-Type"],
      },
      deployOptions: {
        stageName: "prod",
      },
    });

    const contact = api.root.addResource("contact");
    contact.addMethod("POST", new apigateway.LambdaIntegration(contactFn));

    // ── Output ─────────────────────────────────────────────────────────────
    new CfnOutput(this, "ApiUrl", {
      value: api.url,
      description: "Contact Service API Gateway URL",
      exportName: "ContactServiceApiUrl",
    });
  }
}

module.exports = { ContactServiceStack };