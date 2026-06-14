import { Router, type IRouter } from "express";
import healthRouter from "./health";
import chatRouter from "./chat";
import documentsRouter from "./documents";
import casesRouter from "./cases";
import connectorsRouter from "./connectors";

const router: IRouter = Router();

router.use(healthRouter);
router.use(chatRouter);
router.use(documentsRouter);
router.use(casesRouter);
router.use(connectorsRouter);

export default router;
