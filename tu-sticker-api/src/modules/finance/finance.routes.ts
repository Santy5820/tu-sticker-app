import { Router } from "express";
import { asyncHandler } from "../../shared/middlewares/asyncHandler";
import { authMiddleware, requireRoles } from "../../shared/middlewares/auth.middleware";
import { FinanceController } from "./finance.controller";
import invoicesRoutes from "./invoices/invoices.routes";

const router = Router();
const financeController = new FinanceController();

// Facturas (documentos internos de venta).
router.use("/invoices", invoicesRoutes);

// Movimientos de caja (ingresos y egresos).
const movementsRouter = Router();
movementsRouter.use(authMiddleware, requireRoles("ADMIN"));
movementsRouter.post("/", asyncHandler(financeController.create));
movementsRouter.get("/", asyncHandler(financeController.findAll));
movementsRouter.get("/:id", asyncHandler(financeController.findById));
movementsRouter.patch("/:id", asyncHandler(financeController.update));
movementsRouter.delete("/:id", asyncHandler(financeController.void));
router.use("/movements", movementsRouter);

export default router;
