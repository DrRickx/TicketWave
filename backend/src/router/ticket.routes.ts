import { Router } from "express";
import { TicketController } from "../controller/ticket.controller";

const router = Router({ mergeParams: true });

router.get("/", TicketController.listTickets);
router.post("/", TicketController.create);
router.post("/:ticketId/buy", TicketController.buy)
router.patch("/:ticketId", TicketController.update);

export default router;
