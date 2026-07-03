import type React from "react";
import { DESTINO } from "../../../lib/constants";
import { Icon } from "../../../lib/Icon";
import { toast } from "../../../lib/toast";

import type { MigrationData } from "../../../types/migration";
import { waitForElement } from "../utils/comodatoDomHelpers";

interface ComodatoProcessActionsProps {
  selectedOption: string | null;
  onStartComodato: () => void;
  onLancamentoSaida: () => void;
  onFinishComodato: () => void;
  collectedData: MigrationData | null;
  isAlreadyConcluido?: boolean;
}

export const ComodatoProcessActions: React.FC<ComodatoProcessActionsProps> = ({
  selectedOption,
  onStartComodato,
  onLancamentoSaida,
  onFinishComodato,
  collectedData,
  isAlreadyConcluido = false,
}) => {
  const isOrigem = window.location.host.includes("35");
  const isDestino = window.location.host.includes("53");
  const pathname = window.location.pathname;

  return (
    <>
      {isAlreadyConcluido && (
        <div className="sgp-success-banner animate-fade">
          <span className="sgp-success-banner-title">
            <Icon name="✅" size={16} /> COMODATO JÁ CONCLUÍDO
          </span>
          <span className="sgp-success-banner-subtitle">
            Este cliente já foi concluído nesta rodada. Evite lançar duas vezes!
          </span>
        </div>
      )}

      <div className="sgp-mt-24">
        <h4 className="sgp-module-section-title">
          {isDestino
            ? "2. Ações de Cadastro (Manual / Fallback)"
            : "2. Processo de Cadastro"}
        </h4>

        {/* Botão para QUEM ESTÁ NO .35 (Origem) */}
        {isOrigem && (
          <button
            className={`sgp-btn ${selectedOption && !isAlreadyConcluido ? "sgp-btn-success" : "sgp-btn-secondary"} sgp-comodato-btn-outlined`}
            disabled={!selectedOption || isAlreadyConcluido}
            onClick={onStartComodato}
            style={{
              fontSize: "0.95rem",
              opacity: selectedOption && !isAlreadyConcluido ? 1 : 0.5,
            }}
          >
            {isAlreadyConcluido ? (
              <>
                <Icon name="✓" size={14} /> Já Concluído na Fila
              </>
            ) : selectedOption ? (
              <>
                <Icon name="🚀" size={16} /> 2. Abrir Cadastro no .53
              </>
            ) : (
              "Selecione um equipamento primeiro"
            )}
          </button>
        )}

        {/* Botões para QUEM ESTÁ NO .53 (Destino) */}
        {isDestino && (
          <>
            {/* Caso 1: Está na lista de clientes (resultado da busca) */}
            {pathname.includes("/admin/cliente/list/") && (
              <button
                className="sgp-btn sgp-btn-success sgp-comodato-btn-outlined"
                disabled={isAlreadyConcluido}
                onClick={() => {
                  const firstClient = document.querySelector(
                    'a[href*="/contratos/"]'
                  ) as HTMLAnchorElement;
                  if (firstClient) firstClient.click();
                  else toast.error("Nenhum cliente encontrado na lista.");
                }}
                style={{
                  opacity: isAlreadyConcluido ? 0.5 : 1,
                }}
              >
                {isAlreadyConcluido ? (
                  <>
                    <Icon name="✓" size={14} /> Entrada Bloqueada (Já Concluído)
                  </>
                ) : (
                  <>
                    <Icon name="🚀" size={16} /> 2. Entrar no Cliente Encontrado
                  </>
                )}
              </button>
            )}

            {/* Caso 2: Está na tela do cliente (/edit/ ou /contratos/) mas não na aba de vendas */}
            {(pathname.includes("/edit/") ||
              pathname.includes("/contratos/")) &&
              !pathname.includes("/vendas/") && (
                <button
                  className="sgp-btn sgp-btn-success sgp-comodato-btn-outlined"
                  disabled={isAlreadyConcluido}
                  onClick={async () => {
                    const btnVendas = document.getElementById("vendasdo");
                    if (btnVendas) btnVendas.click();
                    else toast.error("Aba Comodato/Venda não encontrada.");
                  }}
                  style={{
                    opacity: isAlreadyConcluido ? 0.5 : 1,
                  }}
                >
                  {isAlreadyConcluido ? (
                    <>
                      <Icon name="✓" size={14} /> Aba Bloqueada (Já Concluído)
                    </>
                  ) : (
                    <>
                      <Icon name="🚀" size={16} /> 2. Abrir Aba Comodato/Venda
                    </>
                  )}
                </button>
              )}

            {/* Caso 3: Já está na aba de vendas (/vendas/) e precisa abrir o cadastro novo */}
            {pathname.includes("/vendas/") && (
              <button
                className="sgp-btn sgp-btn-success sgp-comodato-btn-outlined"
                disabled={isAlreadyConcluido}
                onClick={async () => {
                  try {
                    const btnCadastrar = await waitForElement(
                      "a.button.green.kitinstalacao_choice",
                      3000
                    );
                    if (btnCadastrar) {
                      const onclickAttr = btnCadastrar.getAttribute("onclick");
                      const match = onclickAttr?.match(/cliente_id=(\d+)/);
                      if (match?.[1]) {
                        window.location.href = `${DESTINO}/admin/djadmin/?extra=estoque/comodato/add&cliente_id=${match[1]}`;
                      } else {
                        btnCadastrar.click();
                      }
                    } else {
                      toast.error("Botão de Novo Cadastro não encontrado.");
                    }
                  } catch {
                    toast.error(
                      "Botão de Novo Cadastro não encontrado (timeout)."
                    );
                  }
                }}
                style={{
                  opacity: isAlreadyConcluido ? 0.5 : 1,
                }}
              >
                {isAlreadyConcluido ? (
                  <>
                    <Icon name="✓" size={14} /> Cadastro Bloqueado (Já
                    Concluído)
                  </>
                ) : (
                  <>
                    <Icon name="🚀" size={16} /> 2. Iniciar Novo Cadastro
                  </>
                )}
              </button>
            )}
          </>
        )}
      </div>

      {!isOrigem &&
        (pathname.includes("/contratos/") || pathname.includes("/vendas/")) && (
          <div className="sgp-mt-24">
            <h4 className="sgp-module-section-title">
              3. Finalizar (Após Salvar)
            </h4>
            <button
              className="sgp-btn sgp-btn-primary sgp-comodato-btn-outlined"
              disabled={isAlreadyConcluido}
              onClick={onLancamentoSaida}
              style={{
                fontSize: "0.95rem",
                opacity: isAlreadyConcluido ? 0.5 : 1,
              }}
            >
              {isAlreadyConcluido ? (
                <>
                  <Icon name="✓" size={14} /> Lançamento Bloqueado (Já
                  Concluído)
                </>
              ) : (
                <>
                  <Icon name="📤" size={16} /> 3. Ir para Lançar Saída
                </>
              )}
            </button>
          </div>
        )}

      {isDestino && collectedData?.isSaidaClicked && (
        <div className="sgp-mt-24">
          <h4 className="sgp-module-section-title">4. Concluir Fila</h4>
          <button
            className="sgp-btn sgp-btn-success sgp-comodato-btn-outlined animate-fade"
            onClick={onFinishComodato}
            style={{ fontSize: "0.95rem" }}
          >
            <Icon name="✅" size={16} /> 4. Concluir e fechar página
          </button>
        </div>
      )}
    </>
  );
};
