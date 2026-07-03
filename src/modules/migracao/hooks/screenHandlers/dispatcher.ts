import type { SGPScreen } from "../../../../lib/detect";
import { handleActivateClient } from "./activateClient";
import { handleAutoStart } from "./autoStart";
import { handleCancelContract } from "./cancelContract";
import { handleCheckOnline } from "./checkOnline";
import { handleCollectFttx } from "./collectFttx";
import { handleDeauthOnu } from "./deauthOnu";
import { handleDestinoClientList } from "./destinoClientList";
import { handleEditOnu } from "./editOnu";
import { handleOrigemCliente } from "./origemCliente";
import { handleOrigemServicoList } from "./origemServicoList";
import { handleProvisionOnu } from "./provisionOnu";
import { handleTl1Terminal } from "./tl1Terminal";
import type { ScreenHandlerContext } from "./types";

const handlers: Partial<
  Record<SGPScreen, (ctx: ScreenHandlerContext) => Promise<void>>
> = {
  origem_servico_list: handleOrigemServicoList,
  origem_cliente: handleOrigemCliente,
  destino_cliente_list: handleDestinoClientList,
  destino_cliente: handleDestinoClientList,
  destino_auth_onu: handleProvisionOnu,
  destino_onu_tl1: handleTl1Terminal,
  destino_fttx: handleTl1Terminal,
  origem_servico: handleCancelContract,
  origem_contrato_cancel: handleCancelContract,
  origem_login_change: handleCancelContract,
  origem_onu_edit: handleEditOnu,
};

const universalHandlers: Array<(ctx: ScreenHandlerContext) => Promise<void>> = [
  handleAutoStart,
  handleCollectFttx,
  handleDeauthOnu,
  handleActivateClient,
  handleCheckOnline,
];

export async function dispatchScreenHandlers(
  ctx: ScreenHandlerContext
): Promise<void> {
  const { screen } = ctx;

  const specific = handlers[screen];
  if (specific) {
    await specific(ctx);
  }

  for (const handler of universalHandlers) {
    await handler(ctx);
  }
}
