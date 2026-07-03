export { clickOrSimulate } from "./clickUtils";

import { clickInMainWorld } from "./clickUtils";
import { checkExistingComodatos } from "./comodato";
import {
  activateClient,
  autoSelectUnauthOnu,
  fillAuthOnu,
  searchAndClickOnu,
  sendTl1,
  waitAjax,
} from "./destino";
import {
  cancelContract,
  changeLogin,
  collectOnuData,
  collectServiceData,
  deauthOnu,
  goToEditOnu,
  parseFttxDetails,
} from "./origem";
import {
  autoSearchContract,
  autoSearchLogin,
  findClientViaAutocomplete,
} from "./search";

export const sgp = {
  clickInMainWorld,
  collectServiceData,
  parseFttxDetails,
  collectOnuData,
  goToEditOnu,
  deauthOnu,
  cancelContract,
  changeLogin,
  waitAjax,
  autoSelectUnauthOnu,
  searchAndClickOnu,
  fillAuthOnu,
  activateClient,
  sendTl1,
  autoSearchLogin,
  autoSearchContract,
  findClientViaAutocomplete,
  checkExistingComodatos,
};
