const formatMm = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 20 });

export function startLintelsPilot(root, wasm) {
  const form = root.querySelector("form");
  const openingWidth = root.querySelector("#opening-width");
  const secondWidth = root.querySelector("#second-width");
  const errorOutput = root.querySelector("#calculation-error");
  const firstSpan = root.querySelector("#first-span");
  const firstLength = root.querySelector("#first-length");
  const secondSpan = root.querySelector("#second-span");
  const secondLength = root.querySelector("#second-length");

  function showResult() {
    const result = wasm.calculate_lintels(openingWidth.valueAsNumber, secondWidth.valueAsNumber);
    try {
      firstSpan.textContent = formatSpan(result.first_start_mm, result.first_end_mm);
      firstLength.textContent = formatMm.format(result.first_length_mm);
      secondSpan.textContent = formatSpan(result.second_start_mm, result.second_end_mm);
      secondLength.textContent = formatMm.format(result.second_length_mm);
    } finally {
      result.free();
    }
    errorOutput.textContent = "";
  }

  openingWidth.value = wasm.initial_opening_width_mm();
  secondWidth.value = wasm.initial_second_width_mm();
  showResult();

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      showResult();
    } catch (error) {
      if (!(error instanceof wasm.PilotError)) {
        throw error;
      }
      try {
        errorOutput.textContent = errorMessage(error, wasm.PilotErrorKind);
      } finally {
        error.free();
      }
    }
  });
  root.hidden = false;
}

function formatSpan(start, end) {
  return `${formatMm.format(start)} až ${formatMm.format(end)}`;
}

function errorMessage(error, kind) {
  const amount = formatMm.format(error.amount_mm);
  switch (error.kind) {
    case kind.FirstOutsideWall:
      return `První překlad přesahuje líc zdi o ${amount} mm.`;
    case kind.SecondOutsideWall:
      return `Druhý překlad přesahuje líc zdi o ${amount} mm.`;
    case kind.Overlap:
      return `Překlady se překrývají o ${amount} mm.`;
    default:
      return "Výpočet nelze provést. Zadej platné kladné šířky.";
  }
}
