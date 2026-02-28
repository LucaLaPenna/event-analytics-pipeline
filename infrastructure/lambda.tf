# Rebuild the TS bundle and zip it locally
resource "null_resource" "build_lambda" {
  triggers = {
    # Rebuild when these change
    src_hash = sha1(join("", [
      for f in fileset("${path.module}/../backend/lambda/src", "**/*.ts") :
      filesha1("${path.module}/../backend/lambda/src/${f}")
    ]))
    pkg_json = filesha1("${path.module}/../backend/lambda/package.json")
    tsconfig = filesha1("${path.module}/../backend/lambda/tsconfig.json")
  }

  provisioner "local-exec" {
    working_dir = "${path.module}/../"
    command     = "bash scripts/build.sh"
  }
}

resource "aws_iam_role" "lambda_exec" {
  name = "ts_lambda_exec_role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17",
    Statement = [{
      Effect    = "Allow",
      Action    = "sts:AssumeRole",
      Principal = { Service = "lambda.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "lambda_basic" {
  role       = aws_iam_role.lambda_exec.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

resource "aws_lambda_permission" "allow_http_invoke" {
  statement_id  = "AllowHttpApiInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.ts_lambda.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.http_api.execution_arn}/*/*"
}

resource "aws_lambda_function" "ts_lambda" {
  function_name    = var.lambda_name
  role             = aws_iam_role.lambda_exec.arn
  handler          = "index.handler"
  runtime          = "nodejs22.x"

  filename         = "${path.module}/../backend/lambda/lambda.zip"
  source_code_hash = filebase64sha256("${path.module}/../backend/lambda/lambda.zip")

  depends_on = [null_resource.build_lambda]
}

resource "aws_lambda_function_url" "url" {
  function_name      = aws_lambda_function.ts_lambda.function_name
  authorization_type = "NONE"
}
