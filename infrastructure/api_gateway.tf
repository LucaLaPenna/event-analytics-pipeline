resource "aws_apigatewayv2_api" "http_api" {
  name          = "${var.project_name}-http"
  protocol_type = "HTTP"

  cors_configuration {
    allow_origins     = ["http://localhost:3000"]   # add your prod origin later
    allow_methods     = ["GET","POST","OPTIONS"]
    allow_headers     = ["content-type", "authorization"]
    expose_headers    = []
    max_age           = 3600
    allow_credentials = false
  }
}


resource "aws_apigatewayv2_integration" "http_integration" {
  api_id                 = aws_apigatewayv2_api.http_api.id
  integration_type       = "AWS_PROXY"
  integration_uri        = aws_lambda_function.ts_lambda.invoke_arn
  payload_format_version = "2.0"
}

resource "aws_apigatewayv2_route" "default_route" {
  api_id    = aws_apigatewayv2_api.http_api.id
  route_key = "$default"  

  target = "integrations/${aws_apigatewayv2_integration.http_integration.id}"
}

resource "aws_apigatewayv2_stage" "dev" {
  api_id = aws_apigatewayv2_api.http_api.id
  name   = "dev"
  auto_deploy =  true

  access_log_settings {
    destination_arn = aws_cloudwatch_log_group.api_logs.arn
    format = jsonencode({
      requestId      = "$context.requestId"
      httpMethod     = "$context.httpMethod"
      routeKey       = "$context.routeKey"
      status         = "$context.status"
      protocol       = "$context.protocol"
      responseLength = "$context.responseLength"
      requestTime    = "$context.requestTime"
      integrationLatency = "$context.integrationLatency"
    })
  }
}