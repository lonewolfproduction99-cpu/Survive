// ===== Survive: the body (calories, water, body heat, energy, health, sickness) =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// tick() moves the stats on by some in-game hours. The Area scene calls it every frame with the
// hours that passed and what the player is doing; sleeping, resting and travel call it in steps.
SV.Body = {
  // How warm it feels here (°C): air, plus a lit fire close by, plus the shelter when in camp, minus
  // wet clothes (rain, wading: see SV.Weather).
  feltTemp(area, x, y) {
    const B = SV.B();
    let t = SV.Run.airTemp();
    if (area && area.fire.lit && SV.util.dist(x, y, area.cx, area.cy) < (B.FireRadius || 230)) t += B.FireWarmth || 14;
    if (area && area.shelter && SV.World.inCamp(area, x, y)) t += B.ShelterWarmth || 7;
    t -= SV.Weather.chill(SV.run.player);
    t += this.furWarmth();
    return t;
  },
  // Fur clothes in the bag are worn: each kind counts once (a hood and a cloak).
  furWarmth() {
    let w = 0;
    for (const id of Object.keys(SV.run.inv)) if (SV.run.inv[id] > 0 && SV.item(id).Warmth) w += SV.item(id).Warmth;
    return w;
  },
  // An animal's bite or charge.
  wound(n, by) {
    const p = SV.run.player;
    p.health = Math.max(0, p.health - n);
    p.hurtBy = by;
    p.hurtAt = SV.now();
  },
  // act: {kcal, water, energy} extra costs already summed for this step; temp: felt temperature
  tick(hours, act, temp) {
    const B = SV.B();
    const p = SV.run.player;
    const drain = SV.Run.difficulty().Drain || 1;
    act = act || {};
    const before = { kcal: p.kcal, water: p.water, heat: p.heat, energy: p.energy };
    p.kcal -= ((B.KcalPerHour || 85) * hours + (act.kcal || 0)) * drain;
    // Hot maps (the island) make you thirsty faster.
    p.water -= ((B.WaterPerHour || 3.2) * hours + (act.water || 0)) * drain * (SV.Run.map().ThirstMul || 1);
    if (p.sick > 0) {
      // A medic shakes sickness off faster (perk SickMul < 1).
      const mild = SV.Run.perk('SickMul', 1);
      p.water -= (B.SickWaterPerHour || 3) * hours * mild;
      p.sick = Math.max(0, p.sick - hours / mild);
    }
    if (act.sleep) p.energy += (B.SleepEnergyPerHour || 11) * hours;
    else if (act.rest) p.energy += (B.RestEnergyPerHour || 8) * hours;
    else p.energy -= ((B.EnergyPerHour || 4.5) * hours + (act.energy || 0)) * drain;
    const comfort = B.ComfortTemp || 16;
    if (temp < comfort) p.heat -= (comfort - temp) * (B.HeatLossPerDegreeHour || 0.9) * hours * drain;
    else p.heat += (B.HeatGainPerHour || 14) * hours * Math.min(1, 0.3 + (temp - comfort) / 6);
    p.kcal = SV.util.clamp(p.kcal, 0, B.MaxKcal || 3000);
    p.water = SV.util.clamp(p.water, 0, 100);
    p.heat = SV.util.clamp(p.heat, 0, 100);
    p.energy = SV.util.clamp(p.energy, 0, 100);
    // Health: hurt by anything at its limit, healed slowly when everything is fine.
    let hurt = 0;
    if (p.kcal <= 0) hurt += 0.5;
    if (p.water <= 0) hurt += 1;
    if (p.heat <= 15) hurt += p.heat <= 5 ? 1.5 : 0.7;
    if (p.energy <= 0) hurt += 0.4;
    let dh = -hurt * (B.HealthLossPerHour || 6) * hours;
    if (p.sick > 0) dh -= (B.SickHealthPerHour || 2) * hours * SV.Run.perk('SickMul', 1);
    if (!hurt && p.sick <= 0 && p.kcal > 300 && p.water > 25 && p.heat > 40) {
      dh += (B.HealthRegenPerHour || 1.5) * hours * (act.sleep ? 2 : 1) * SV.Run.perk('HealMul', 1);
    }
    p.health = SV.util.clamp(p.health + dh, 0, 100);
    // Warnings when a stat crosses a line.
    const warn = [];
    const crossed = (k, line) => before[k] > line && p[k] <= line;
    if (crossed('kcal', 500)) warn.push('You are getting very hungry.');
    if (crossed('kcal', 0)) warn.push('You are starving.');
    if (crossed('water', 25)) warn.push('You are thirsty.');
    if (crossed('water', 0)) warn.push('You are dehydrated!');
    if (crossed('heat', 35)) warn.push('You are getting cold. Find a fire or shelter.');
    if (crossed('heat', 15)) warn.push('Hypothermia is setting in!');
    if (crossed('energy', 20)) warn.push('You are exhausted. Rest or sleep soon.');
    return warn;
  },
  dead() {
    return SV.run.player.health <= 0;
  },
  // Shivering, exhaustion and wounds make the hands shaky: a wider aiming cone.
  shake() {
    const p = SV.run.player;
    let s = 1;
    if (p.heat < 35) s += 0.6;
    if (p.energy < 25) s += 0.4;
    if (p.sick > 0) s += 0.3;
    return s;
  },
  // Walking speed factor: tired and overloaded players are slow.
  speedFactor() {
    const B = SV.B();
    const p = SV.run.player;
    let f = 1;
    if (p.energy < 20) f *= B.SlowWhenTired || 0.7;
    if (SV.Run.weight() > SV.Run.carryLimit()) f *= B.CarryOverSlow || 0.6;
    return f;
  },
  eat(id) {
    const it = SV.item(id);
    const p = SV.run.player;
    const msgs = [];
    if (!it.Kcal || !SV.Run.count(id)) return msgs;
    SV.Run.remove(id);
    p.kcal = Math.min(SV.B().MaxKcal || 3000, p.kcal + it.Kcal);
    SV.run.stats.eaten += it.Kcal;
    msgs.push('+' + it.Kcal + ' kcal');
    if (it.Water) {
      p.water = Math.min(100, p.water + it.Water);
      msgs.push('+' + it.Water + '% water');
    }
    if (it.Energy) {
      p.energy = Math.min(100, p.energy + it.Energy);
      msgs.push('+' + it.Energy + ' energy');
    }
    if (it.Poison) {
      p.sick = Math.max(p.sick, it.Poison);
      p.health = Math.max(1, p.health - (it.Poison >= 5 ? 12 : 6));
      msgs.push('Your stomach cramps. The ' + it.Name.toLowerCase() + ' ' + (it.Name.endsWith('s') ? 'were' : 'was') + ' poisonous!');
    } else if (it.Raw && Math.random() < it.Raw * SV.Run.dif('SickMul') * SV.Run.perk('SickMul', 1)) {
      p.sick = Math.max(p.sick, 4);
      msgs.push('The raw meat makes you sick.');
    }
    return msgs;
  },
  // A bandage (or anything with Heal): health back, more for a medic and with Medicine levels.
  heal(id) {
    const it = SV.item(id);
    const p = SV.run.player;
    if (!it.Heal || !SV.Run.count(id)) return '';
    SV.Run.remove(id);
    const n = Math.round(it.Heal * SV.Run.perk('HealMul', 1) * (1 + SV.Run.level('medicine') * 0.02));
    p.health = Math.min(100, p.health + n);
    return 'You bind your wounds. Health +' + n;
  },
  drink(amount, unsafeChance) {
    const p = SV.run.player;
    p.water = Math.min(100, p.water + amount);
    if (unsafeChance && Math.random() < unsafeChance * SV.Run.dif('SickMul') * SV.Run.perk('SickMul', 1)) {
      p.sick = Math.max(p.sick, 5);
      return 'The water tasted off... you feel sick.';
    }
    return '';
  },
};
