import { getDb } from "../db/connection.js";
import { getClientIp } from "../middleware/auditLogger.js";
import * as orderCancelService from "../services/orderCancelService.js";
import * as orderService from "../services/orderService.js";
import { streamOrderReceiptPdf } from "../services/pdfReceiptService.js";
import { sendOk } from "../utils/response.js";

export const listOrders = (req, res) => sendOk(res, orderService.listUserOrders(getDb(), req.user.id, req.query));
export const getOrder = (req, res) => sendOk(res, orderService.getOrderDetail(getDb(), req.paramId, req.user, getClientIp(req)));
export const createOrder = (req, res) => sendOk(res, orderService.placeOrder(getDb(), req.user.id, req.validated, getClientIp(req)), 201);
export const confirmOrder = (req, res) => sendOk(res, orderService.confirmOrder(getDb(), req.paramId, req.user.id, getClientIp(req)));
export const cancelOrder = (req, res) => sendOk(res, orderCancelService.cancelOrder(getDb(), req.paramId, req.user.id, getClientIp(req)));
export const verifyHandover = (req, res) => sendOk(res, orderService.verifyHandoverQr(getDb(), req.paramId, req.user.id, req.validated.qr_token, getClientIp(req)));
export const reportNoShow = (req, res) => sendOk(res, orderService.reportNoShow(getDb(), req.paramId, req.user, req.validated, getClientIp(req)));
export const openDispute = (req, res) => sendOk(res, orderService.openDispute(getDb(), req.paramId, req.user.id, req.validated.reason_note, getClientIp(req)));

export async function downloadReceiptPdf(req, res) {
  const order = orderService.loadOrderForReceipt(getDb(), req.paramId, req.user, getClientIp(req));
  await streamOrderReceiptPdf(res, order, { isSeller: order.seller_id === req.user.id });
}
