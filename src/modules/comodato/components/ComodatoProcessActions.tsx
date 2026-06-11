import React from "react";
import { toast } from "../../../lib/toast";
import { waitForElement } from "../utils/comodatoDomHelpers";

import type { MigrationData } from "../../../types/migration";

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
        <div
          className="animate-fade"
          style={{
            background: "rgba(166, 227, 161, 0.1)",
            border: "1px solid var(--sgp-success)",
            borderRadius: "8px",
            padding: "12px",
            marginTop: "16px",
            textAlign: "center",
            display: "flex",
            flexDirection: "column",
            gap: "4px",
          }}
        >
          <span
            style={{
              color: "var(--sgp-success)",
              fontWeight: "bold",
              fontSize: "0.85rem",
            }}
          >
            ✅ COMODATO JÁ CONCLUÍDO
          </span>
          <span style={{ color: "var(--sgp-text-muted)", fontSize: "0.7rem" }}>
            Este cliente já foi concluído nesta rodada. Evite lançar duas vezes!
          </span>
        </div>
      )}

      <div style={{ marginTop: "24px" }}>
        <h4
          style={{
            margin: "0 0 12px 0",
            fontSize: "0.85rem",
            color: "var(--sgp-text-muted)",
          }}
        >
          {isDestino
            ? "2. Ações de Cadastro (Manual / Fallback)"
            : "2. Processo de Cadastro"}
        </h4>

        {/* Botão para QUEM ESTÁ NO .35 (Origem) */}
        {isOrigem && (
          <button
            className={`sgp-btn ${selectedOption && !isAlreadyConcluido ? "sgp-btn-success" : "sgp-btn-secondary"}`}
            disabled={!selectedOption || isAlreadyConcluido}
            onClick={onStartComodato}
            style={{
              width: "100%",
              padding: "12px",
              fontSize: "0.95rem",
              fontWeight: "bold",
              opacity: selectedOption && !isAlreadyConcluido ? 1 : 0.5,
            }}
          >
            {isAlreadyConcluido
              ? "✓ Já Concluído na Fila"
              : selectedOption
                ? "🚀 2. Abrir Cadastro no .53"
                : "Selecione um equipamento primeiro"}
          </button>
        )}

        {/* Botões para QUEM ESTÁ NO .53 (Destino) */}
        {isDestino && (
          <>
            {/* Caso 1: Está na lista de clientes (resultado da busca) */}
            {pathname.includes("/admin/cliente/list/") && (
              <button
                className="sgp-btn sgp-btn-success"
                disabled={isAlreadyConcluido}
                onClick={() => {
                  const firstClient = document.querySelector(
                    'a[href*="/contratos/"]'
                  ) as HTMLAnchorElement;
                  if (firstClient) firstClient.click();
                  else toast.error("Nenhum cliente encontrado na lista.");
                }}
                style={{
                  width: "100%",
                  padding: "12px",
                  fontWeight: "bold",
                  opacity: isAlreadyConcluido ? 0.5 : 1,
                }}
              >
                {isAlreadyConcluido
                  ? "✓ Entrada Bloqueada (Já Concluído)"
                  : "🚀 2. Entrar no Cliente Encontrado"}
              </button>
            )}

            {/* Caso 2: Está na tela do cliente (/edit/ ou /contratos/) mas não na aba de vendas */}
            {(pathname.includes("/edit/") ||
              pathname.includes("/contratos/")) &&
              !pathname.includes("/vendas/") && (
                <button
                  className="sgp-btn sgp-btn-success"
                  disabled={isAlreadyConcluido}
                  onClick={async () => {
                    const btnVendas = document.getElementById("vendasdo");
                    if (btnVendas) btnVendas.click();
                    else toast.error("Aba Comodato/Venda não encontrada.");
                  }}
                  style={{
                    width: "100%",
                    padding: "12px",
                    fontWeight: "bold",
                    opacity: isAlreadyConcluido ? 0.5 : 1,
                  }}
                >
                  {isAlreadyConcluido
                    ? "✓ Aba Bloqueada (Já Concluído)"
                    : "🚀 2. Abrir Aba Comodato/Venda"}
                </button>
              )}

            {/* Caso 3: Já está na aba de vendas (/vendas/) e precisa abrir o cadastro novo */}
            {pathname.includes("/vendas/") && (
              <button
                className="sgp-btn sgp-btn-success"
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
                      if (match && match[1]) {
                        window.location.href = `http://201.158.20.53:8000/admin/djadmin/?extra=estoque/comodato/add&cliente_id=${match[1]}`;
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
                  width: "100%",
                  padding: "12px",
                  fontWeight: "bold",
                  opacity: isAlreadyConcluido ? 0.5 : 1,
                }}
              >
                {isAlreadyConcluido
                  ? "✓ Cadastro Bloqueado (Já Concluído)"
                  : "🚀 2. Iniciar Novo Cadastro"}
              </button>
            )}
          </>
        )}
      </div>

      {!isOrigem &&
        (pathname.includes("/contratos/") || pathname.includes("/vendas/")) && (
          <div style={{ marginTop: "24px" }}>
            <h4
              style={{
                margin: "0 0 12px 0",
                fontSize: "0.85rem",
                color: "var(--sgp-text-muted)",
              }}
            >
              3. Finalizar (Após Salvar)
            </h4>
            <button
              className="sgp-btn sgp-btn-primary"
              disabled={isAlreadyConcluido}
              onClick={onLancamentoSaida}
              style={{
                width: "100%",
                padding: "12px",
                fontSize: "0.95rem",
                fontWeight: "bold",
                opacity: isAlreadyConcluido ? 0.5 : 1,
              }}
            >
              {isAlreadyConcluido
                ? "✓ Lançamento Bloqueado (Já Concluído)"
                : "📤 3. Ir para Lançar Saída"}
            </button>
          </div>
        )}

      {isDestino &&
        (pathname.includes("/contratos/") ||
          pathname.includes("/vendas/") ||
          pathname.includes("/djadmin/") ||
          pathname.includes("/lancamento/estoque/")) &&
        (collectedData?.isSaidaClicked ||
          pathname.includes("/lancamento/estoque/")) && (
          <div style={{ marginTop: "24px" }}>
            <h4
              style={{
                margin: "0 0 12px 0",
                fontSize: "0.85rem",
                color: "var(--sgp-text-muted)",
              }}
            >
              4. Concluir Fila
            </h4>
            <button
              className="sgp-btn sgp-btn-success animate-fade"
              onClick={onFinishComodato}
              style={{
                width: "100%",
                padding: "12px",
                fontSize: "0.95rem",
                fontWeight: "bold",
              }}
            >
              ✅ 4. Concluir e fechar página
            </button>
          </div>
        )}
    </>
  );
};
