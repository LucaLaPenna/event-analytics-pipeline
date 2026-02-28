variable "project_name" {
  description = "The name of the project"
  type        = string
  default     = "event-analytics"
}

variable "region" {
  description = "AWS region"
  type        = string
  default     = "eu-west-2"
}

variable "lambda_name" {
  type    = string
  default = "ts-hello-dev"
}
