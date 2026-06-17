export { waitForElement, waitForText } from "./waitFor";
export { clickOrSimulate, clickInMainWorld } from "./clickUtils";

export {
  collectServiceData,
  parseFttxDetails,
  collectOnuData,
  goToEditOnu,
  deauthOnu,
  cancelContract,
  changeLogin,
} from "./origem";

export {
  waitAjax,
  autoSelectUnauthOnu,
  searchAndClickOnu,
  fillAuthOnu,
  activateClient,
  sendTl1,
} from "./destino";

export {
  autoSearchLogin,
  autoSearchContract,
  findClientViaAutocomplete,
} from "./search";

export { checkExistingComodatos } from "./comodato";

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
