import { Catch, Logger, type ArgumentsHost, type ExceptionFilter } from "@nestjs/common";
import type { Response } from "express";
import { KeewayApiError } from "@keeway/js/server";

@Catch(KeewayApiError)
export class KeewayErrorFilter implements ExceptionFilter {
  catch(err: KeewayApiError, host: ArgumentsHost) {
    Logger.error(`${err.status} ${err.code}: ${err.message} (${err.requestId})`, "Keeway");
    host.switchToHttp().getResponse<Response>().status(502).json({ error: "Could not reach Keeway. Try again." });
  }
}
