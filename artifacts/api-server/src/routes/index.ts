import { Router, type IRouter } from "express";
import healthRouter from "./health";
import employeesRouter from "./employees";
import providersRouter from "./providers";
import initialBalancesRouter from "./initial-balances";
import facturesRouter from "./factures";
import remboursementsRouter from "./remboursements";
import deductionsRouter from "./deductions";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(employeesRouter);
router.use(providersRouter);
router.use(initialBalancesRouter);
router.use(facturesRouter);
router.use(remboursementsRouter);
router.use(deductionsRouter);
router.use(dashboardRouter);

export default router;
