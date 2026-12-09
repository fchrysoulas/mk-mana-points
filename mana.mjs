const MODULE_ID = "mk-mana-points";
const LEGACY_ID = "wow-mana";
const COSTS = Object.freeze({ 1: 1, 2: 3, 3: 5, 4: 7, 5: 9, 6: 11, 7: 13, 8: 15, 9: 17 });
const SPELL_POINT_COSTS = Object.freeze({ 1: 2, 2: 3, 3: 5, 4: 6, 5: 7, 6: 9, 7: 10, 8: 11, 9: 13 });
const FULL_MANA = Object.freeze([0, 3, 6, 9, 12, 16, 20, 24, 28, 33, 38, 43, 48, 54, 60, 66, 72, 79, 86, 93, 100]);
const HALF_MANA = Object.freeze([0, 0, 2, 3, 4, 5, 7, 9, 11, 13, 15, 18, 21, 24, 27, 30, 34, 38, 42, 46, 50]);
const LEVELS = Object.keys(COSTS).map(Number);
const LEGACY_LEVELS = LEVELS.slice(0, 5);
const PACT_SLOT_VALUE = "system.spells.pact.value";
const SPENDING_TYPES = ["casts", "features"];
const pendingWrites = new Map();
const dialogClasses = new WeakMap();
const castPayments = new WeakMap();

function eligibleActor(actor) {
  return actor?.documentName === "Actor" && actor.type === "character" && !actor.isToken;
}

function flagScope(document) {
  return document.flags?.[MODULE_ID] || !document.flags?.[LEGACY_ID] ? MODULE_ID : LEGACY_ID;
}

function manaFlag(document, key) {
  return document.flags?.[flagScope(document)]?.[key];
}

function enabled(actor) {
  return eligibleActor(actor) && manaFlag(actor, "enabled") === true;
}

function pactMana(actor, costs = COSTS) {
  const slots = actor.system.spells?.pact;
  const cost = costs[slots?.level];
  if (!slots?.max || !cost) return null;
  const slotsLeft = Math.max(0, Math.min(slots.max, slots.value ?? 0));
  return { level: slots.level, cost, slotsLeft, available: slotsLeft * cost, maximum: slots.max * cost };
}

function handbookMaximum(actor) {
  const classes = actor.itemTypes.class.filter(cls => cls.spellcasting?.type === "spell");
  if (!classes.length) return 0;
  const model = CONFIG.DND5E.spellcasting.spell;
  const progression = { spell: 0 };
  for (const cls of classes) {
    actor.constructor.computeClassProgression(progression, cls, { actor, count: classes.length });
  }
  if (!progression.spell) return 0;

  const spellcasting = classes[0].spellcasting;
  if (classes.length === 1 && model.progression[spellcasting.progression]?.divisor === 2) {
    const level = Math.min(spellcasting.levels, 20);
    // Modern half casters have two level 1 slots at class level 1.
    return level === 1 ? 2 : HALF_MANA[level] ?? 0;
  }
  return FULL_MANA[Math.min(progression.spell, 20)] ?? 0;
}

function manaState(actor) {
  // Existing characters finish their current adventuring day with their original slot and Mana balances.
  const handbook = !enabled(actor) || manaFlag(actor, "handbook") === true;
  const spellPoints = handbook || manaFlag(actor, "spellPoints") === true;
  const costs = handbook ? COSTS : SPELL_POINT_COSTS;
  const levels = spellPoints ? LEVELS : LEGACY_LEVELS;
  const slots = actor.system.spells;
  const maxima = levels.map(level => slots?.[`spell${level}`]?.max ?? 0);
  const maximum = handbook ? handbookMaximum(actor)
    : levels.reduce((sum, level) => sum + maxima[level - 1] * costs[level], 0);
  const counters = Object.fromEntries(SPENDING_TYPES.map(type => {
    const recorded = manaFlag(actor, type);
    return [type, levels.map(level => {
      const count = recorded?.[level];
      return Number.isSafeInteger(count) && count >= 0 ? count : 0;
    })];
  }));
  const spent = levels.reduce((sum, level) => {
    return sum + (counters.casts[level - 1] + counters.features[level - 1]) * costs[level];
  }, 0);
  const recordedAdjustment = manaFlag(actor, "adjustment");
  // Discard credit above the pool cap so a later cast always pays its normal cost.
  const adjustment = Math.min(Number.isSafeInteger(recordedAdjustment) ? recordedAdjustment : 0, spent);
  return { handbook, spellPoints, costs, levels, maximum, spent, adjustment,
    available: Math.max(0, maximum - spent + adjustment), maxima,
    pact: pactMana(actor, costs), ...counters };
}

function manaBalance({ available, maximum, pact }) {
  const balances = [];
  if (maximum) balances.push(`Mana ${available}/${maximum}`);
  if (pact) balances.push(`Pact Mana ${pact.available}/${pact.maximum}`);
  return balances.join(" · ") || "Mana 0/0";
}

function manaMeter({ available, maximum }, label, name = label) {
  return `<div class="mk-mana-points-sheet-meter" role="meter" aria-label="${name}" aria-valuemin="0"
      aria-valuenow="${available}" aria-valuemax="${maximum}" data-tooltip="${name}"
      style="--mk-mana-points-fill: ${100 * available / maximum}%">
    <span class="mk-mana-points-sheet-label">${label}</span><span class="mk-mana-points-sheet-value">${available} / ${maximum}</span>
  </div>`;
}

function manaResource(balance, label, pool, name = label) {
  return `<div class="mk-mana-points-sheet-resource">
    ${manaMeter(balance, label, name)}
    <button type="button" class="mk-mana-points-edit unbutton" data-mana-pool="${pool}"
        aria-label="Edit ${name}" data-tooltip="Edit ${name}" title="Edit ${name}">
      <i class="fa-solid fa-pen" inert></i>
    </button>
  </div>`;
}

function renderManaBar(app, root) {
  const actor = app.document;
  if (!eligibleActor(actor)) return;

  let row = root.querySelector(".mk-mana-points-sheet-row");
  const coreHp = root.querySelector(".sidebar .meter.hit-points")?.closest(".meter-group");
  const hp = coreHp ?? root.querySelector(".actor-vitals > .hp-row");
  const state = actor.isOwner && enabled(actor) && hp ? manaState(actor) : null;
  if (!state?.maximum && !state?.pact) {
    row?.remove();
    return;
  }

  row ??= root.ownerDocument.createElement("div");
  row.className = coreHp ? "mk-mana-points-sheet-row meter-group" : "mk-mana-points-sheet-row";
  const meters = [];
  if (state.maximum) meters.push(manaResource(state, "Mana", "mana"));
  if (state.pact) meters.push(manaResource(state.pact, "Pact", "pact", "Pact Mana"));
  row.innerHTML = meters.join("");
  row.onclick = event => {
    const button = event.target.closest("[data-mana-pool]");
    if (!button || !row.contains(button)) return;
    event.preventDefault();
    event.stopPropagation();
    openManaEditor(actor, button.dataset.manaPool).catch(error => {
      console.error("MK Mana Points", error);
      ui.notifications.error("The Mana edit could not be saved.");
    });
  };
  if (hp.nextElementSibling !== row) hp.after(row);
}

function castLimit(state, level) {
  if (state.spellPoints) return level >= 6 ? 1 : Infinity;
  return level === 1 ? Infinity : state.maxima[level - 1] + 1;
}

function limitedUses(state, level) {
  const casts = state.casts[level - 1];
  return level >= 6 ? casts + state.features[level - 1] : casts;
}

function manaError(state, level, type = "casts") {
  if (!state.maxima[level - 1]) return `Level ${level} is outside this character's Mana progression.`;
  if ((type === "casts" || level >= 6) && limitedUses(state, level) >= castLimit(state, level)) {
    return `You have used your level ${level} Mana allowance.`;
  }
  if (state.available < state.costs[level]) return `You need ${state.costs[level]} Mana at level ${level}.`;
  return null;
}

function manaLevel(state, slotKey) {
  const level = Number(/^spell([1-9])$/.exec(slotKey ?? "")?.[1]);
  return state.levels.includes(level) ? level : null;
}

function manaSpell(activity, usage) {
  return enabled(activity.actor) && activity.isSpell && activity.item.system.level > 0
    && activity.requiresSpellSlot && !usage.cause && !activity.isScaledScroll;
}

function usesSlot(activity, usage) {
  const paying = usage.consume === true || usage.consume?.spellSlot === true;
  return paying && activity.consumption.spellSlot && manaSpell(activity, usage);
}

function paymentOptions(activity, state) {
  const { level, method } = activity.item.system;
  const models = CONFIG.DND5E.spellcasting;
  const choices = [];
  for (const key of [`spell${level}`, "pact"]) {
    const slot = activity.actor.system.spells[key];
    if (!slot?.max || !slot.type || slot.level < level) continue;
    if (method !== slot.type && (models[method]?.exclusive?.spells || models[slot.type]?.exclusive?.slots)) continue;
    if (key === "pact") {
      if (!state.pact) continue;
      choices.push({ key, label: `${state.pact.cost} Pact Mana`,
        error: state.pact.slotsLeft ? null : "There is no Pact Mana available for this spell." });
    } else if (state.levels.includes(level)) {
      const cap = castLimit(state, level);
      const left = Math.max(0, cap - limitedUses(state, level));
      const limit = Number.isFinite(cap) ? ` (${left}/${cap} uses left)` : "";
      choices.push({ key, label: `${state.costs[level]} Mana${limit}`, error: manaError(state, level) });
    } else {
      // Older characters still spend native high-level slots until their next Long Rest.
      choices.push({ key, label: `Level ${level} spell slot`, error: slot.value ? null : "No spell slots remain at this level." });
    }
  }
  return choices;
}

function warn(message) {
  ui.notifications.warn(message);
  return false;
}

function counterPath(actor, type, level) {
  return `flags.${flagScope(actor)}.${type}.${level}`;
}

function adjustmentPath(actor) {
  return `flags.${flagScope(actor)}.adjustment`;
}

function resetMana(actor, updates) {
  updates[`flags.${flagScope(actor)}.handbook`] = true;
  updates[`flags.${flagScope(actor)}.spellPoints`] = true;
  updates[adjustmentPath(actor)] = 0;
  for (const type of SPENDING_TYPES) {
    for (const level of LEVELS) updates[counterPath(actor, type, level)] = 0;
  }
}

// Reject overlapping resource writes from this client while the native update is in flight.
function acquire(actor, operation) {
  if (pendingWrites.has(actor.uuid)) return warn("A Mana update is pending. Try again in a moment.");
  const timer = setTimeout(() => release(actor, operation), 15000);
  pendingWrites.set(actor.uuid, { operation, timer });
  return true;
}

function release(actor, operation) {
  const pending = pendingWrites.get(actor.uuid);
  if (pending?.operation !== operation) return;
  clearTimeout(pending.timer);
  pendingWrites.delete(actor.uuid);
}

function manaDialog(BaseDialog) {
  if (dialogClasses.has(BaseDialog)) return dialogClasses.get(BaseDialog);

  class ManaCastingDialog extends BaseDialog {
    async _prepareScalingContext(context) {
      context.hasScaling = false;
      return context;
    }

    async _prepareConsumptionContext(context, options) {
      context = await super._prepareConsumptionContext(context, options);
      const payment = context.fields.find(field => field.name === "consume.spellSlot");
      if (payment) {
        payment.field = new foundry.data.fields.BooleanField({
          label: "Spend Mana or a spell slot",
          hint: "Clear this for a ritual or a granted free casting."
        });
        if (usesSlot(this.activity, this.config)) {
          const state = manaState(this.actor);
          const choices = paymentOptions(this.activity, state);
          const available = choices.filter(choice => !choice.error);
          const selected = available.find(choice => choice.key === this.config.manaPayment) ?? available[0];
          this.config.manaPayment = selected?.key ?? null;
          if (available.length > 1) {
            context.fields.push({
              name: "manaPayment", value: selected.key,
              field: new foundry.data.fields.StringField({ label: "Pay with", required: true, blank: false,
                choices: Object.fromEntries(available.map(choice => [choice.key, choice.label])) })
            });
          }
          const cost = selected ? `Cost: ${selected.label}.` : choices[0]?.error ?? "No eligible payment is available.";
          context.notes.push({ type: selected ? "info" : "warn", message: `${cost} ${manaBalance(state)}.` });
        }
      }
      return context;
    }
  }

  dialogClasses.set(BaseDialog, ManaCastingDialog);
  return ManaCastingDialog;
}

function prepareCast(activity, usage, message) {
  if (!usesSlot(activity, usage)) return;
  const actor = activity.actor;
  const state = manaState(actor);
  const pactCard = message?.message && manaFlag(message.message, "pactPayment");
  const slotKey = pactCard ? "pact" : usage.manaPayment ?? usage.spell?.slot;
  const choice = paymentOptions(activity, state).find(option => option.key === slotKey);
  if (!choice) return warn("No eligible payment is available for this spell at its base level.");
  if (choice.error) return warn(choice.error);
  // D&D5e already resolved the spell at base level. Use the actual slot for its native payment delta.
  usage.spell = { ...usage.spell, slot: slotKey };
  const level = manaLevel(state, slotKey);
  if (!level) return;

  // Explicit consume:true also enables native actions and other activity resources.
  if (usage.consume === true) usage.consume = { action: true, resources: true, spellSlot: false };
  else usage.consume.spellSlot = false;
  castPayments.set(usage, level);
}

function recordPactCast(activity, usage, message, updates) {
  if (usage.spell?.slot !== "pact" || !usesSlot(activity, usage)) return;
  if (foundry.utils.getProperty(updates.actor, PACT_SLOT_VALUE) === undefined) return;
  const actor = activity.actor;
  const pact = pactMana(actor);
  if (!pact) return;
  if (!pact.slotsLeft) return warn("There is no Pact Mana available for this spell.");
  if (!acquire(actor, usage)) return false;

  // Native slot storage keeps Pact features, rest recovery and chat refunds on the same balance.
  foundry.utils.setProperty(updates.actor, PACT_SLOT_VALUE, pact.slotsLeft - 1);
  castPayments.set(usage, "pact");
  if (!message.message) foundry.utils.setProperty(message, `data.flags.${MODULE_ID}.pactPayment`, true);
}

function spendForCast(activity, usage, message, updates) {
  const level = castPayments.get(usage);
  if (!level) return recordPactCast(activity, usage, message, updates);
  const actor = activity.actor;
  if (!enabled(actor)) return warn("Mana was disabled. Open the spell again to cast it.");
  const state = manaState(actor);
  const error = manaError(state, level);
  if (error) return warn(error);
  if (!acquire(actor, usage)) return false;

  updates.actor[counterPath(actor, "casts", level)] = state.casts[level - 1] + 1;
  updates.actor[adjustmentPath(actor)] = state.adjustment;
  // Native chat re-consumption has no original slot choice. The Mana panel handles refunds.
  message.hasConsumption = false;
}

async function changeCounter(actor, { type, level, change }) {
  if (!enabled(actor) || !game.user.isGM) return;
  const state = manaState(actor);
  if (!state.levels.includes(level)) return warn("Choose a level in this character's Mana pool.");
  const count = state[type][level - 1];
  if (change < 0 && !count) return warn("There is no recorded Mana payment at that level.");
  if (change > 0) {
    const error = manaError(state, level, type);
    if (error) return warn(error);
  }
  const operation = {};
  if (!acquire(actor, operation)) return;
  try {
    const nextSpent = state.spent + change * state.costs[level];
    await actor.update({
      [counterPath(actor, type, level)]: count + change,
      [adjustmentPath(actor)]: Math.min(state.adjustment, nextSpent)
    });
    const { available, maximum } = manaState(actor);
    ui.notifications.info(`Mana ${available}/${maximum}`);
  } finally {
    release(actor, operation);
  }
}

async function setManaValue(actor, pool, value) {
  if (!actor.isOwner || !enabled(actor)) return;
  const operation = {};
  if (!acquire(actor, operation)) return;
  try {
    const state = manaState(actor);
    const balance = pool === "pact" ? state.pact : state;
    if (!balance?.maximum) return warn("This Mana pool is no longer available.");
    if (!Number.isSafeInteger(value) || value < 0 || value > balance.maximum) {
      return warn(`Enter a whole Mana value from 0 to ${balance.maximum}.`);
    }
    if (pool === "pact") {
      if (value % balance.cost) return warn(`Pact Mana changes in steps of ${balance.cost}.`);
      await actor.update({ [PACT_SLOT_VALUE]: value / balance.cost });
    } else {
      await actor.update({ [adjustmentPath(actor)]: value - state.maximum + state.spent });
    }
  } finally {
    release(actor, operation);
  }
}

async function openManaEditor(actor, pool) {
  if (!actor.isOwner || !enabled(actor)) return;
  const state = manaState(actor);
  const balance = pool === "pact" ? state.pact : state;
  if (!balance?.maximum) return;
  const name = pool === "pact" ? "Pact Mana" : "Mana";
  const step = pool === "pact" ? balance.cost : 1;
  const hint = pool === "pact" ? `Pact Mana changes in steps of ${step}.`
    : "High-level spell allowances use their own ledger.";
  const result = await foundry.applications.api.DialogV2.wait({
    window: { title: `Edit ${name}` },
    content: `<div class="form-group">
      <label for="mk-mana-points-current">Current ${name}</label>
      <input id="mk-mana-points-current" name="value" type="number" value="${balance.available}"
          min="0" max="${balance.maximum}" step="${step}" required>
      </div><p>Maximum ${balance.maximum}. ${hint}</p>`,
    buttons: [
      { action: "save", label: "Save", default: true,
        callback: (_event, button) => button.form.elements.value.valueAsNumber },
      { action: "cancel", label: "Cancel" }
    ],
    rejectClose: false
  });
  if (typeof result === "number") await setManaValue(actor, pool, result);
}

async function openManaPanel(actor) {
  const { DialogV2 } = foundry.applications.api;
  const state = manaState(actor);
  if (!enabled(actor)) {
    if (!game.user.isGM || (!state.maximum && !state.pact)) {
      return warn("Add a class with Spellcasting or Pact Magic first.");
    }
    const enable = await DialogV2.confirm({
      window: { title: "Enable Mana" },
      content: `<p>Enable Mana for this character after a Long Rest?</p><p>${manaBalance(state)}</p>`
    });
    if (!enable || enabled(actor)) return;
    const operation = {};
    if (!acquire(actor, operation)) return;
    try {
      const updates = { [`flags.${flagScope(actor)}.enabled`]: true };
      resetMana(actor, updates);
      await actor.update(updates);
    } finally {
      release(actor, operation);
    }
    return;
  }

  const rows = state.levels.filter(level => state.maxima[level - 1] || state.casts[level - 1]
    || state.features[level - 1]).map(level => {
    const limit = castLimit(state, level);
    const remaining = Number.isFinite(limit) ? Math.max(0, limit - limitedUses(state, level)) : "—";
    return `<tr><td>${level}</td><td>${state.costs[level]}</td><td>${state.casts[level - 1]}</td>
      <td>${state.features[level - 1]}</td><td>${remaining}</td></tr>`;
  }).join("");
  const transition = !state.handbook
    ? "<p>Handbook Mana takes effect on your next Long Rest.</p>" : "";
  const pactSummary = state.pact ? `<p>Each Pact cast costs ${state.pact.cost} Mana at level ${state.pact.level}.
    Pact Mana refills on a Short or Long Rest.</p>` : "";
  const table = rows ? `
    <table><thead><tr><th>Spell level</th><th>Mana cost</th><th>Casts</th><th>Feature payments</th><th>Uses left</th></tr></thead>
    <tbody>${rows}</tbody></table>` : "";
  const summary = `<p><strong>${manaBalance(state)}</strong></p>${transition}${pactSummary}${table}`;

  if (!game.user.isGM) {
    await DialogV2.prompt({ window: { title: "Mana" }, content: summary, ok: { label: "Close" } });
    return;
  }

  const levelOptions = state.levels.map(level => `<option value="${level}">${level}</option>`).join("");
  const adjustment = rows ? `
      <div class="form-group"><label for="mk-mana-points-level">Spell level</label>
        <select id="mk-mana-points-level" name="level">${levelOptions}</select></div>
      <div class="form-group"><label for="mk-mana-points-operation">Adjustment</label>
        <select id="mk-mana-points-operation" name="operation">
          <option value="cast">Refund one Mana cast</option>
          <option value="spend">Spend Mana on a feature</option>
          <option value="feature">Refund one feature payment</option>
        </select></div>` : "";
  const buttons = [{ action: "close", label: "Close", default: !rows }, { action: "disable", label: "Disable Mana" }];
  if (rows) buttons.unshift({
    action: "apply", label: "Apply adjustment", default: true,
    callback: (_event, button) => ({
      level: Number(button.form.elements.level.value),
      operation: button.form.elements.operation.value
    })
  });
  const result = await DialogV2.wait({ window: { title: "Mana" }, content: summary + adjustment, buttons });

  if (result === "disable") {
    const disable = await DialogV2.confirm({
      window: { title: "Disable Mana" },
      content: "<p>Return this character to standard spell slots after a Long Rest?</p>"
    });
    if (!disable) return;
    const operation = {};
    if (!acquire(actor, operation)) return;
    try {
      await actor.update({ [`flags.${flagScope(actor)}.enabled`]: false });
    } finally {
      release(actor, operation);
    }
  } else if (result && typeof result === "object") {
    const type = result.operation === "cast" ? "casts" : "features";
    const change = result.operation === "spend" ? 1 : -1;
    await changeCounter(actor, { type, level: result.level, change });
  }
}

Hooks.once("ready", () => {
  if (game.modules.get(LEGACY_ID)?.active) {
    if (game.user.isGM) warn("Disable Warcraft Mana (wow-mana), then reload to use MK Mana Points.");
    return;
  }
  if (game.system.id !== "dnd5e" || foundry.utils.isNewerVersion("6.0.6", game.system.version)) return;
  if (game.settings.get("dnd5e", "rulesVersion") !== "modern") {
    if (game.user.isGM) warn("MK Mana Points needs the Modern D&D rules in the world settings.");
    return;
  }

  Hooks.on("renderApplicationV2", renderManaBar);
  Hooks.on("getHeaderControlsApplicationV2", (app, controls) => {
    const actor = app.document;
    if (!eligibleActor(actor) || !actor.isOwner || (!game.user.isGM && !enabled(actor))) return;
    controls.push({
      action: "mkManaPoints",
      label: enabled(actor) ? "Mana" : "Enable Mana",
      icon: "fa-solid fa-droplet",
      onClick: () => openManaPanel(actor).catch(error => {
        console.error("MK Mana Points", error);
        ui.notifications.error("The Mana panel could not complete the requested operation.");
      })
    });
  });

  Hooks.on("dnd5e.preUseActivity", (activity, usage, dialog) => {
    if (!manaSpell(activity, usage)) return;
    const baseSlot = `spell${activity.item.system.level}`;
    usage.manaPayment = usage.spell?.slot === "pact" ? "pact" : baseSlot;
    usage.spell = { ...usage.spell, slot: baseSlot };
    usage.scaling = 0;
    dialog.applicationClass = manaDialog(dialog.applicationClass);
  });
  Hooks.on("dnd5e.preActivityConsumption", prepareCast);
  Hooks.on("dnd5e.activityConsumption", spendForCast);
  Hooks.on("dnd5e.postActivityConsumption", (activity, usage) => {
    if (usage.manaPayment === "pact") usage.spell.slot = `spell${activity.item.system.level}`;
    if (castPayments.delete(usage)) release(activity.actor, usage);
  });

  Hooks.on("dnd5e.preRestCompleted", (actor, result) => {
    const longRest = result.type === "long";
    if (!enabled(actor) || (!longRest && (result.type !== "short" || !pactMana(actor)))) return;
    if (!acquire(actor, result)) return false;
    if (longRest) resetMana(actor, result.updateData);
  });
  Hooks.on("dnd5e.restCompleted", (actor, result) => release(actor, result));
});
