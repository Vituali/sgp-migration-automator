window.confirm = () => true;
console.log('[SGP Extension] window.confirm overridden in MAIN world.');

window.addEventListener('SGP_SELECT2_SET_VALUE', (e) => {
  const { selector, value } = e.detail;
  const $ = window.jQuery || window.$;
  if ($) {
    $(selector).val(value).trigger('change');
  }
});

window.addEventListener('SGP_SELECT2_SET_BY_TEXT', (e) => {
  const { selector, text } = e.detail;
  const $ = window.jQuery || window.$;
  if ($) {
    const $el = $(selector);
    $el.find('option').each(function() {
      const $this = $(this);
      if ($this.text().toUpperCase().includes(text.toUpperCase())) {
        $el.val($this.val()).trigger('change');
        return false;
      }
    });
  }
});
