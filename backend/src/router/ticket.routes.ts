import { Router } from "express";
import { TicketController } from "../controller/ticket.controller";
import { buyTicketSchema, createTicketSchema, updateTicketSchema } from "../schema/ticket.schema";
import { csrfGuard } from "../middleware/Csrf.middleware";
import { validate } from "../middleware/validate";

const router = Router({ mergeParams: true });

router.get("/", TicketController.listTickets);
router.post("/", validate(createTicketSchema), csrfGuard, TicketController.create);
router.post("/:ticketId/buy", validate(buyTicketSchema), csrfGuard, TicketController.buy)
router.patch("/:ticketId", validate(updateTicketSchema), csrfGuard, TicketController.update);

export default router;
