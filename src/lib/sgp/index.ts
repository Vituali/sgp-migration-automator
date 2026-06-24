export { clickOrSimulate } from "./clickUtils";

import {
  collectServiceData,
  parseFttxDetails,
  collectOnuData,
  goToEditOnu,
  deauthOnu,
  cancelContract,
  changeLogin,
} from "./origem";
import {
  waitAjax,
  autoSelectUnauthOnu,
  searchAndClickOnu,
  fillAuthOnu,
  activateClient,
  sendTl1,
} from "./destino";
import {
  autoSearchLogin,
  autoSearchContract,
  findClientViaAutocomplete,
} from "./search";
import { checkExistingComodatos } from "./comodato";
import { clickInMainWorld } from "./clickUtils";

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
