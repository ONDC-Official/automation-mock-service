import { SessionData } from "../../../../session-types";
import { createFulfillments } from "../../api-objects/fulfillments";
import {
	codCollectionTag,
	getCodCollectionAmount,
	upsertTag,
} from "../../api-objects/cod";
import { createGenericOnStatus } from "../on_status_packed/generator";

export async function on_status_order_delivered_cod_generator(
	existingPayload: any,
	sessionData: SessionData
) {
	const generalPayload = createGenericOnStatus(existingPayload, sessionData);
	const order = generalPayload.message.order;
	order.fulfillments = createFulfillments(
		"on_status",
		"on_status_order_delivered",
		sessionData,
		order.fulfillments
	);
	// Delivered and the full amount collected: PAID, with the collection time.
	const collectedAt = new Date().toISOString();
	order.payment = {
		...order.payment,
		params: {
			...order.payment?.params,
			transaction_id: generateSixDigitCode(),
		},
		type: "ON-FULFILLMENT",
		collected_by: "BPP",
		status: "PAID",
		time: {
			timestamp: collectedAt,
		},
	};
	order.tags = upsertTag(
		order.tags,
		codCollectionTag(getCodCollectionAmount(sessionData))
	);
	// updated_at must not be earlier than the collection time.
	order.updated_at = collectedAt;
	return generalPayload;
}

export function generateSixDigitCode(): string {
	return Math.floor(100000 + Math.random() * 900000).toString();
}
