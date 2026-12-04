import { Request, Response } from "express";
import { AuthRequest } from "../../../shared/middlewares/auth.middleware";
import { InvoicesService } from "./invoices.service";

export class InvoicesController {
    private readonly invoicesService = new InvoicesService();

    findAll = async (req: Request, res: Response): Promise<void> => {
        res.status(200).json(await this.invoicesService.findAll(req.query as Record<string, unknown>));
    };

    findById = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
        res.status(200).json(await this.invoicesService.findById(req.params.id));
    };

    createManual = async (req: Request, res: Response): Promise<void> => {
        res.status(201).json(await this.invoicesService.createManual(req.body ?? {}, this.actorId(req)));
    };

    createFromOrder = async (req: Request<{ orderId: string }>, res: Response): Promise<void> => {
        const { invoice, created } = await this.invoicesService.createFromOrder(req.params.orderId, this.actorId(req));
        res.status(created ? 201 : 200).json(invoice);
    };

    updateDraft = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
        res.status(200).json(await this.invoicesService.updateDraft(req.params.id, req.body ?? {}, this.actorId(req)));
    };

    issue = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
        res.status(200).json(await this.invoicesService.issue(req.params.id, req.body ?? {}, this.actorId(req)));
    };

    void = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
        res.status(200).json(await this.invoicesService.void(req.params.id, req.body ?? {}, this.actorId(req)));
    };

    private actorId(req: Request): string {
        return (req as AuthRequest).user!.userId;
    }
}
