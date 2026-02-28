import type { APIGatewayProxyResultV2 } from "aws-lambda";

export const handler = async (event: any): Promise<APIGatewayProxyResultV2> => {
  console.log("Event:", JSON.stringify(event));

  return {
    statusCode: 200,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ok: true, received: event.body })
  };
};
