console.log("[SGP Extension] Main world bridge loaded.");

var getSgpToken = function () {
  var el = document.documentElement;
  if (el && el.dataset && el.dataset.sgpToken) {
    return el.dataset.sgpToken;
  }
  return "";
};

var isValidSgpEvent = function (detail) {
  var expected = getSgpToken();
  return expected && detail && detail.sgpToken === expected;
};

window.addEventListener("SGP_SELECT2_SET_VALUE", function (e) {
  var detail = e.detail;
  if (!isValidSgpEvent(detail)) {
    console.warn(
      "[SGP Inject] Evento SGP_SELECT2_SET_VALUE rejeitado: token invalido"
    );
    return;
  }
  var selector = detail.selector;
  var value = detail.value;
  var $ = window.jQuery || window.$;
  if ($) {
    var $el = $(selector);
    var finalValue = value;

    if ($el.attr("type") === "number") {
      if (value && (value.toLowerCase() === "auto" || isNaN(Number(value)))) {
        finalValue = "0";
      }
    }

    try {
      $el.val(finalValue).trigger("change");
    } catch (err) {
      console.warn(
        "[SGP Extension] Erro ao definir valor via jQuery:",
        selector,
        err
      );
    }
  }
});

window.addEventListener("SGP_SELECT2_SET_BY_TEXT", function (e) {
  var detail = e.detail;
  if (!isValidSgpEvent(detail)) {
    console.warn(
      "[SGP Inject] Evento SGP_SELECT2_SET_BY_TEXT rejeitado: token invalido"
    );
    return;
  }
  var selector = detail.selector;
  var text = detail.text;
  var $ = window.jQuery || window.$;
  if ($) {
    var $el = $(selector);
    var upperTarget = text.toUpperCase().trim();
    var foundValue = null;

    $el.find("option").each(function () {
      var optionText = $(this).text().toUpperCase().trim();
      if (optionText === upperTarget) {
        foundValue = $(this).val();
        return false;
      }
    });

    if (!foundValue) {
      $el.find("option").each(function () {
        var optionText = $(this).text().toUpperCase().trim();
        if (optionText.includes(upperTarget)) {
          foundValue = $(this).val();
          return false;
        }
      });
    }

    if (foundValue) {
      $el.val(foundValue).trigger("change");
    }
  }
});

window.addEventListener("SGP_CLICK_ELEMENT", function (e) {
  var detail = e.detail;
  if (!isValidSgpEvent(detail)) {
    console.warn(
      "[SGP Inject] Evento SGP_CLICK_ELEMENT rejeitado: token invalido"
    );
    return;
  }
  var selector = detail.selector;
  var $ = window.jQuery || window.$;

  var attemptClick = function (el) {
    if (!el) return false;
    try {
      if (el.tagName === "A" && el.target === "_blank") {
        el.target = "_self";
      }
      el.dispatchEvent(
        new MouseEvent("mousedown", {
          bubbles: true,
          cancelable: true,
          view: window,
        })
      );
      if ($) {
        $(el).trigger("click");
      }
      el.click();
      el.dispatchEvent(
        new MouseEvent("mouseup", {
          bubbles: true,
          cancelable: true,
          view: window,
        })
      );
      return true;
    } catch (err) {
      console.error("[SGP Inject] Erro ao clicar:", err);
      return false;
    }
  };

  if (selector) {
    var el = document.querySelector(selector);
    if (el) {
      console.log("[SGP Inject] Executando clique forçado em:", selector);

      var originalConfirm = window.confirm;
      var originalAlert = window.alert;

      var isDisconnect =
        selector.indexOf("disconnect") !== -1 ||
        selector.indexOf("session_only") !== -1 ||
        selector.indexOf("white") !== -1 ||
        selector.indexOf("Remo") !== -1;
      var bypassDuration = isDisconnect ? 10000 : 50;

      window.confirm = function () {
        return true;
      };

      window.alert = function (msg) {
        if (msg) {
          var token = getSgpToken();
          var alertMsg = msg.toLowerCase();
          if (alertMsg.indexOf("desconectado") !== -1) {
            console.log("[SGP Inject] Alerta de desconexão detectado:", msg);
            window.dispatchEvent(
              new CustomEvent("SGP_SESSION_DISCONNECTED_CONFIRMED", {
                detail: { sgpToken: token },
              })
            );
          }
        }
        return true;
      };

      try {
        attemptClick(el);
      } finally {
        setTimeout(function () {
          window.confirm = originalConfirm;
          window.alert = originalAlert;
          console.log("[SGP Inject] Restaurados confirm e alert originais.");
        }, bypassDuration);
      }
    }
  }
});
