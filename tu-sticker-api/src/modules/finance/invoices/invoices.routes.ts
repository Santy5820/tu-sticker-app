import { Router } from "express";
import { asyncHandler } from "../../../shared/middlewares/asyncHandler";
import { authMiddleware, requireRoles } from "../../../shared/middlewares/auth.middleware";
import { InvoicesController } from "./invoices.controller";

const router = Router();
const invoicesController = new InvoicesController();

router.use(authMiddleware);

// Consulta y preparación de borradores: administración y ventas.
router.get("/", requireRoles("ADMIN", "SALES"), asyncHandler(invoicesController.findAll));
router.post("/", requireRoles("ADMIN", "SALES"), asyncHandler(invoicesController.createManual));
router.post("/from-order/:orderId", requireRoles("ADMIN", "SALES"), asyncHandler(invoicesController.createFromOrder));
router.get("/:id", requireRoles("ADMIN", "SALES"), asyncHandler(invoicesController.findById));
router.patch("/:id", requireRoles("ADMIN", "SALES"), asyncHandler(invoicesController.updateDraft));

// Emitir y anular comprometen la numeración y la cartera: solo administración.
router.post("/:id/issue", requireRoles("ADMIN"), asyncHandler(invoicesController.issue));
router.post("/:id/void", requireRoles("ADMIN"), asyncHandler(invoicesController.void));

export default router;
