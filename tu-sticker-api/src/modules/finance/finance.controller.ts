import { Request, Response } from "express";
import { AuthRequest, AuthUserPayload } from "../../shared/middlewares/auth.middleware";
import { FinanceService } from "./finance.service";

export class FinanceController {
    private readonly financeService = new FinanceService();

    create = async (req: Request, res: Response): Promise<void> => {
        const movement = await this.financeService.create(req.body, this.getUser(req).userId);
        res.status(201).json(movement);
    };

    findAll = async (req: Request, res: Response): Promise<void> => {
        const movements = await this.financeService.findAll(req.query as Record<string, unknown>);
        res.status(200).json(movements);
    };

    findById = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
        const movement = await this.financeService.findById(req.params.id);
        res.status(200).json(movement);
    };

    update = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
        const movement = await this.financeService.update(
            req.params.id,
            req.body,
            this.getUser(req).userId,
        );
        res.status(200).json(movement);
    };

    void = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
        await this.financeService.void(req.params.id, this.getUser(req).userId);
        res.status(204).send();
    };

    private getUser(req: Request): AuthUserPayload {
        return (req as AuthRequest).user!;
    }
}
