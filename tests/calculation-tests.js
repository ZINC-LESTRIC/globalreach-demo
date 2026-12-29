/**
 * Globalreach calculation tests (run in browser console after page load,
 * or with Node if you extract the pure functions).
 *
 * Expected behaviour:
 * - chargeable = max(actual, L*W*H/5000), ceil to whole kg
 * - 1–30 kg: table price
 * - 31+ kg: chargeable kg * 2850
 * - total = price_per_box * boxes
 */

(function () {
  const assert = (cond, msg) => {
    if (!cond) throw new Error("FAIL: " + msg);
    console.log("PASS:", msg);
  };

  // Pure copies for Node-friendly testing without DOM
  function chargeableWeight(actual, L, W, H) {
    const vol = (L * W * H) / 5000;
    return Math.ceil(Math.max(actual, vol));
  }

  const RATES = {
    1: 9720, 2: 12800, 3: 14233, 4: 16500, 5: 19000,
    6: 22500, 7: 26800, 8: 27900, 9: 30700, 10: 33000,
    11: 34900, 12: 37000, 13: 41200, 14: 42900, 15: 45900,
    16: 49200, 17: 52400, 18: 56300, 19: 58700, 20: 61300,
    21: 64500, 22: 66900, 23: 70200, 24: 74300, 25: 75700,
    26: 78800, 27: 81000, 28: 84500, 29: 87600, 30: 90800
  };
  const PER_KG = 2850;

  function priceForKg(kg) {
    if (kg <= 0) return 0;
    if (kg <= 30) return RATES[kg];
    return kg * PER_KG;
  }

  // Test 1: exactly 30 kg actual, dimensions that don't exceed vol
  {
    const ch = chargeableWeight(30, 20, 20, 20); // vol = 1.6
    assert(ch === 30, "30 kg actual → chargeable 30");
    assert(priceForKg(ch) === 90800, "30 kg price = 90800");
  }

  // Test 2: 30.1 kg → ceil to 31, per-kg rate
  {
    const ch = chargeableWeight(30.1, 10, 10, 10); // vol = 0.2
    assert(ch === 31, "30.1 kg → chargeable 31");
    assert(priceForKg(ch) === 31 * 2850, "31 kg = 31 * 2850 = " + 31 * 2850);
  }

  // Test 3: volumetric dominates
  {
    // L=50, W=40, H=30 → vol = 50*40*30/5000 = 12
    // actual 5 → chargeable 12
    const ch = chargeableWeight(5, 50, 40, 30);
    assert(ch === 12, "volumetric 12 kg wins over actual 5");
    assert(priceForKg(ch) === 37000, "12 kg table price = 37000");
  }

  // Test 4: fractional vol rounds up
  {
    // 40*30*25/5000 = 6 → exact
    assert(chargeableWeight(1, 40, 30, 25) === 6, "exact vol 6");
    // 40*30*26/5000 = 6.24 → 7
    assert(chargeableWeight(1, 40, 30, 26) === 7, "vol 6.24 → ceil 7");
  }

  // Test 5: multi-box total
  {
    const ch = chargeableWeight(8, 30, 20, 15); // vol=1.8 → 8
    const per = priceForKg(ch); // 27900
    const total = per * 3;
    assert(per === 27900, "8 kg = 27900");
    assert(total === 27900 * 3, "3 boxes total = 83700");
  }

  console.log("\nAll calculation tests passed.");
})();
