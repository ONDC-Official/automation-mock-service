import { SessionData } from "../../../../session-types";
import { init_generator } from "../init/generator";

export async function init_cod_generator(
	existingPayload: any,
	sessionData: SessionData
) {
	existingPayload = await init_generator(existingPayload, sessionData);
	// BNP selects COD; SNP provides fulfillment, so SNP (BPP) collects the cash.
	existingPayload.message.order.payment = {
		...existingPayload.message.order.payment,
		type: "ON-FULFILLMENT",
		collected_by: "BPP",
	};
	return existingPayload;
}
