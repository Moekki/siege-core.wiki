// Rebuilds the data pages (Recipes, Configuration) and the icons from a Siege Core checkout.
// Usage: node _generator/build.js "<path to a Fabric 26.3 checkout of Siege Core>"
const fs = require('fs');
const path = require('path');

const MOD = process.argv[2];
const WIKI = path.join(__dirname, '..');
const RES = path.join(MOD, 'src/main/resources');
const ASSETS = path.join(RES, 'assets/siegecore');
const MC_VERSION = (fs.readFileSync(path.join(MOD, 'gradle.properties'), 'utf8').match(/minecraft_version=(.*)/) || [])[1].trim();
const icons = require('./vanilla-icons');
const JAR = icons.findClientJar(MC_VERSION);
if (!JAR) throw new Error(`no Minecraft ${MC_VERSION} client jar found`);
const renderer = icons.createRenderer(JAR, [RES]);
const lang = JSON.parse(fs.readFileSync(path.join(ASSETS, 'lang/en_us.json'), 'utf8'));

for (const dir of ['items', 'blocks', 'vanilla']) fs.mkdirSync(path.join(WIKI, 'images', dir), { recursive: true });
fs.writeFileSync(path.join(WIKI, 'images/empty.png'), icons.blankPng());

const title = (id) => id.split(':')[1].split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
const nameOf = (id) => {
  const [ns, item] = id.split(':');
  return lang[`item.${ns}.${item}`] || lang[`block.${ns}.${item}`] || title(id);
};
const itemTexture = (id) => path.join(ASSETS, 'textures/item', `${id.split(':')[1]}.png`);

function iconSrc(id) {
  const name = id.split(':')[1];
  if (id.startsWith('siegecore:') && fs.existsSync(itemTexture(id))) {
    fs.copyFileSync(itemTexture(id), path.join(WIKI, 'images/items', `${name}.png`));
    return `images/items/${name}.png`;
  }
  const dir = id.startsWith('minecraft:') ? 'vanilla' : 'blocks';
  const png = renderer.render(id);
  if (!png) throw new Error(`could not render an icon for ${id}`);
  fs.writeFileSync(path.join(WIKI, 'images', dir, `${name}.png`), png);
  return `images/${dir}/${name}.png`;
}

const icon = (id, size) => `<img src="${iconSrc(id)}" width="${size}" height="${size}" alt="${nameOf(id)}" title="${nameOf(id)}">`;
const EMPTY = '<img src="images/empty.png" width="40" height="40" alt="">';

function recipeTable(recipe) {
  const rows = recipe.pattern.map((row) => row.padEnd(3));
  while (rows.length < 3) rows.push('   ');
  const cells = rows.map((row) => `<tr>${[...row].map((symbol) => `<td>${symbol === ' ' ? EMPTY : icon(recipe.key[symbol], 40)}</td>`).join('')}</tr>`).join('');
  const out = recipe.result.id;
  const count = recipe.result.count > 1 ? ` x${recipe.result.count}` : '';
  return `<table><tr><td><table>${cells}</table></td><td>➜</td><td align="center">${icon(out, 48)}<br><b>${nameOf(out)}${count}</b></td></tr></table>`;
}

const RECIPE_GROUPS = [
  ['Core', ['siege_core', 'siege_codex']],
  ['Barricades and traps', ['siege_barricade', 'spike_trap', 'slow_trap', 'flame_trap']],
  ['Support', ['frost_totem', 'repair_pylon', 'war_horn']],
  ['Turrets', ['ballista_turret', 'sky_guard_turret']],
  ['Equipment', ['siege_blade']],
];
let recipes = '# Recipes\n\nAll recipes use a crafting table. Most defenses can also be bought with Siege Tokens, see [Upgrades and Shop](Upgrades-and-Shop#defense-shop).\n';
for (const [heading, ids] of RECIPE_GROUPS) {
  recipes += `\n## ${heading}\n`;
  for (const id of ids) {
    const recipe = JSON.parse(fs.readFileSync(path.join(RES, 'data/siegecore/recipe', `${id}.json`), 'utf8'));
    recipes += `\n### ${nameOf(`siegecore:${id}`)}\n\n${recipeTable(recipe)}\n`;
  }
}
fs.writeFileSync(path.join(WIKI, 'Recipes.md'), recipes);

for (const id of ['warlord_trophy', 'colossus_trophy', 'wyvern_trophy', 'siege_blade', 'siege_codex']) iconSrc(`siegecore:${id}`);
for (const id of ['sapper', 'harrier', 'shield_bearer', 'shaman', 'battering_ram', 'warlord', 'siege_colossus', 'storm_wyvern']) iconSrc(`siegecore:${id}_spawn_egg`);
for (const id of ['siege_core', 'siege_barricade', 'spike_trap', 'slow_trap', 'flame_trap', 'frost_totem', 'repair_pylon', 'ballista_turret', 'sky_guard_turret', 'war_horn']) iconSrc(`siegecore:${id}`);
for (const id of ['iron_ingot', 'diamond', 'emerald']) iconSrc(`minecraft:${id}`);

// ---------------------------------------------------------------- configuration

const source = fs.readFileSync(path.join(MOD, 'src/main/java/com/mki/siegecore/config/SiegeConfig.java'), 'utf8').replace(/\r\n/g, '\n');
const body = source.slice(0, source.indexOf('public void validate') > 0 ? source.indexOf('public void validate') : undefined);
const fields = [...body.matchAll(/^    public (int|double|float|boolean|String) (\w+) = ([^;]+);/gm)].map(([, type, name, value]) => ({
  type, name, value: value.replace(/D$|F$/, '').replace(/^"|"$/g, ''),
}));

const SPLIT = (name) => name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
const LABELS = { CoreArmor: 'Core Armor', ThreatStabilizer: 'Threat Stabilizer', RepairEfficiency: 'Repair Efficiency', AirDefense: 'Air Defense', RewardBooster: 'Reward Booster', EmergencyShield: 'Emergency Shield', CoreRegeneration: 'Core Regeneration', WaveDelay: 'Preparation Time', EliteWard: 'Elite Ward', ShieldDome: 'Shield Dome', TurretCalibration: 'Turret Calibration', Shockwave: 'Core Shockwave' };
const SHOP = { Barricade: 'Siege Barricades', SpikeTrap: 'Spike Traps', SlowTrap: 'Slow Traps', FlameTrap: 'Flame Traps', FrostTotem: 'Frost Totems', RepairPylon: 'Repair Pylons', Ballista: 'Ballista Turrets', SkyGuard: 'Sky Guard Turrets', WarHorn: 'War Horns' };

const EXACT = {
  baseRadius: 'Radius in blocks around the Core that counts as the base. Turrets only fire inside it.',
  minSpawnDistance: 'Closest distance to the Core at which wave mobs spawn.',
  maxSpawnDistance: 'Farthest distance to the Core at which wave mobs spawn.',
  coreMaxHealth: 'Core HP before upgrades and levels.',
  secondsBetweenWaves: 'Pause between two waves.',
  secondsBeforeFirstWave: 'Pause between the invasion start and the first wave.',
  allowInfinityMode: 'Whether bases can switch to Infinity Mode.',
  infinityModeEnabledByDefault: 'New bases start in Infinity Mode.',
  maxInfinityLevel: 'Highest Infinity level.',
  infinityMaxWaves: 'Most waves an Infinity invasion can have.',
  infinityDamageScalingPerLevel: 'Extra damage multiplier per Infinity level above 5.',
  infinityHealthScalingPerLevel: 'Extra mob health multiplier per Infinity level.',
  infinityBossHealthScalingPerLevel: 'Extra boss health multiplier per Infinity level above 1.',
  infinityMaxDamageMultiplier: 'Cap of the Infinity damage multiplier.',
  leaderboardMaxEntries: 'Entries shown by `/siege top`.',
  serverLanguage: 'Language of server-side texts such as the sidebar. Allowed: `en_us`, `de_de`, `fr_fr`, `es_es`, `tr_tr`.',
  coreUpgradesEnabled: 'Whether Core upgrades can be bought.',
  coreArmorHpPerLevel: 'Core Armor: extra Core HP per level.',
  threatStabilizerReductionPerLevel: 'Threat Stabilizer: share of Threat removed per level.',
  threatStabilizerMaxReduction: 'Threat Stabilizer: highest total reduction.',
  repairEfficiencyBonusPerLevel: 'Repair Efficiency: extra repair per level.',
  airDefensePhantomReductionPerLevel: 'Air Defense: share of Phantom pressure removed per level.',
  airDefenseMaxReduction: 'Air Defense: highest total reduction.',
  rewardBoosterTokenBonusPerLevel: 'Reward Booster: extra Tokens per level.',
  emergencyShieldHealPercent: 'Emergency Shield: share of the Core HP restored when it triggers.',
  coreRegenerationHpPerLevel: 'Core Regeneration: HP restored per tick of the effect and level.',
  coreRegenerationIntervalSeconds: 'Core Regeneration: seconds between heals.',
  waveDelaySecondsPerLevel: 'Preparation Time: extra seconds between waves per level.',
  waveDelayFirstWaveSecondsPerLevel: 'Preparation Time: extra seconds before the first wave per level.',
  eliteWardChanceReductionPerLevel: 'Elite Ward: share of the Elite chance removed per level.',
  eliteWardMaxChanceReduction: 'Elite Ward: highest total chance reduction.',
  eliteWardMaxEliteReductionPerLevel: 'Elite Ward: Elites fewer per wave and level.',
  shieldDomeHpPerLevel: 'Shield Dome: Core damage absorbed each wave, per level.',
  turretCalibrationDamagePerLevel: 'Turret Calibration: extra turret damage per level.',
  shockwaveDamagePerLevel: 'Core Shockwave: damage per level.',
  shockwaveRadius: 'Core Shockwave: radius in blocks.',
  defenseBlocksEnabled: 'Whether defense blocks work at all.',
  defenseBlockMobAttackRange: 'How close a siege mob must be to attack a defense block.',
  defenseBlockMobAttackCooldownTicks: 'Ticks between such attacks.',
  defenseTrapTriggerCooldownTicks: 'Ticks before a trap can trigger again.',
  defenseTrapsConsumeCharges: 'Whether traps wear out when they trigger.',
  spikeTrapDamage: 'Spike Trap damage.',
  spikeTrapSlowSeconds: 'Spike Trap slow duration.',
  spikeTrapSlowAmplifier: 'Spike Trap slow strength (0 = Slowness I).',
  slowTrapDurationSeconds: 'Slow Trap slow duration.',
  slowTrapAmplifier: 'Slow Trap slow strength (0 = Slowness I).',
  flameTrapDamage: 'Flame Trap damage.',
  flameTrapRadius: 'Flame Trap radius.',
  flameTrapCooldownTicks: 'Ticks between Flame Trap bursts.',
  frostTotemRadius: 'Frost Totem radius.',
  frostTotemDurationSeconds: 'Frost Totem slow duration.',
  frostTotemAmplifier: 'Frost Totem slow strength (0 = Slowness I).',
  frostTotemIntervalTicks: 'Ticks between Frost Totem pulses.',
  repairPylonRadius: 'How far a Repair Pylon may be from the Core.',
  repairPylonHealAmount: 'Core HP healed per pulse.',
  repairPylonIntervalSeconds: 'Seconds between pulses.',
  ballistaIntervalTicks: 'Ticks between Ballista Turret shots.',
  ballistaRange: 'Ballista Turret range.',
  ballistaDamage: 'Ballista Turret damage.',
  skyGuardIntervalTicks: 'Ticks between Sky Guard shots.',
  skyGuardRange: 'Sky Guard range.',
  skyGuardDamage: 'Sky Guard damage.',
  warHornRadius: 'Radius of the War Horn buff.',
  warHornDurationSeconds: 'War Horn buff duration.',
  warHornCooldownSeconds: 'War Horn recharge time.',
  siegeMobGlowEnabled: 'Siege mobs glow when only a few are left.',
  preventSiegeMobFriendlyFire: 'Siege mobs only hurt defenders and their pets.',
  reattachExistingSiegeMobsAfterRecovery: 'Picks surviving siege mobs back up after a server restart.',
  preventFluidSpawns: 'Mobs do not spawn in or on fluids.',
  skipCustomMobsMissingFlyingSpeed: 'Skips custom flyers without a flying speed attribute, which would crash the server.',
  flyingSpawnHeightAboveGround: 'Height above ground at which flyers spawn.',
  flyingMobLeashRadius: 'Flyers farther than this from the Core are pulled back.',
  flyingMobCoreStrikeCooldownTicks: 'Ticks between air strikes on the Core by a flyer. `0` turns air strikes off.',
  siegeMobsFocusCoreFirst: 'Siege mobs go for the Core and only briefly retaliate.',
  siegeMobRetaliationFocusTicks: 'How long a mob stays on an attacker.',
  siegeMobRetaliationMaxDistance: 'Farthest distance a mob chases an attacker.',
  defenseShopEnabled: 'Whether the defense shop is available.',
  coreLevelingEnabled: 'Whether the Core earns XP and levels.',
  coreLevelMax: 'Highest Core level.',
  coreXpRequiredBase: 'XP needed for the first level.',
  coreXpRequiredPerLevel: 'Extra XP needed for each further level.',
  coreXpPerClearedWave: 'XP per cleared wave.',
  coreXpPerCompletedInvasion: 'XP per won invasion.',
  coreXpPerInfinityLevel: 'Extra XP per Infinity level.',
  coreLevelHpBonusPerLevel: 'Bonus Core HP per level.',
  coreLevelRewardBonusPerLevel: 'Bonus final Tokens per level.',
  enhancedInvasionEventsEnabled: 'Adds the stronger side effects of Arrow Rain and Blood Moon.',
  eventCombinationsEnabled: 'Lets Infinity waves roll two events.',
  eventCombinationFromInfinityLevel: 'Lowest Infinity level for combined events.',
  eventCombinationChance: 'Chance of a combined event.',
  eventCombinationChancePerInfinityLevel: 'Extra chance per Infinity level.',
  eventCombinationMaxChance: 'Cap of that chance.',
  bossRushEventEnabled: 'Whether Boss Rush can occur.',
  bossRushFromStage: 'Lowest stage for Boss Rush.',
  bossRushFromInfinityLevel: 'Lowest Infinity level for Boss Rush.',
  bossRushMinBosses: 'Fewest bosses in a Boss Rush.',
  bossRushMaxBosses: 'Most bosses in a Boss Rush.',
  waveMobBaseCount: 'Mobs per wave before scaling.',
  waveMobPerStageMultiplier: 'Extra mobs per stage.',
  waveMobPerWaveBonus: 'Extra mobs per wave number.',
  ravagerFromWave: 'First wave with Ravagers.',
  ravagerSpawnChance: 'Chance per mob to be a Ravager.',
  evokerFromStage: 'First stage with Evokers.',
  evokerFromWave: 'First wave with Evokers.',
  evokerSpawnChance: 'Chance per mob to be an Evoker.',
  phantomFromWave: 'First wave with Phantoms.',
  phantomSpawnChance: 'Chance per mob to be a Phantom.',
  maxPhantomsPerWave: 'Most Phantoms per wave.',
  siegeMonstersEnabled: 'Adds the Siege Core monsters to waves.',
  siegeMonsterChance: 'Chance per mob to be a Siege Core monster on wave 1.',
  siegeMonsterChancePerWave: 'Extra chance per wave.',
  siegeMonsterMaxChance: 'Cap of that chance.',
  sapperFromWave: 'First wave with Sappers.',
  harrierFromWave: 'First wave with Harriers.',
  maxHarriersPerWave: 'Most Harriers per wave.',
  shieldBearerFromWave: 'First wave with Shield Bearers.',
  shamanFromWave: 'First wave with Siege Shamans.',
  maxShamansPerWave: 'Most Siege Shamans per wave.',
  batteringRamFromWave: 'First wave with Battering Rams.',
  maxBatteringRamsPerWave: 'Most Battering Rams per wave.',
  customInvasionMobsEnabled: 'Turns on the custom mob pool, see [Compatibility and API](Compatibility-and-API).',
  customMobWeightedAgainstVanilla: 'Custom mob weights compete directly with vanilla mobs instead of using the chance below.',
  customMobVanillaWeight: 'Weight of the vanilla mobs in that comparison.',
  customBossVanillaWeight: 'Weight of the vanilla bosses in that comparison.',
  customMobSpawnChance: 'Chance per mob to be a custom mob when weights are off.',
  customMobSpawnChancePerStage: 'Extra chance per stage.',
  customMobSpawnChancePerInfinityLevel: 'Extra chance per Infinity level.',
  customMobMaxSpawnChance: 'Cap of that chance.',
  maxCustomMobsPerWave: 'Most custom mobs per wave.',
  customBossMobChance: 'Chance that a boss is a custom mob.',
  eliteMobsEnabled: 'Whether Elites appear.',
  eliteFromStage: 'First stage with Elites.',
  eliteFromInfinityLevel: 'First Infinity level with Elites.',
  eliteFromWave: 'First wave with Elites.',
  eliteSpawnChance: 'Chance per mob to be an Elite.',
  eliteSpawnChancePerStage: 'Extra chance per stage.',
  eliteSpawnChancePerInfinityLevel: 'Extra chance per Infinity level.',
  eliteMaxSpawnChance: 'Cap of that chance.',
  maxEliteMobsPerWave: 'Most Elites per wave.',
  eliteHealthMultiplier: 'Elite health multiplier.',
  eliteDamageMultiplier: 'Elite damage multiplier.',
  eliteSpeedMultiplier: 'Elite speed multiplier.',
  flameEliteFireTicks: 'Ticks a Flame Skeleton sets targets on fire.',
  messageIntervalSeconds: 'Seconds between status messages.',
  autoIncreaseDifficultyPerClearedWave: 'Legacy setting, no longer used.',
  showThreatBossBar: 'Shows the Threat boss bar.',
  despawnEnemiesOnFail: 'Removes siege mobs when the Core falls.',
  despawnEnemiesOnWin: 'Removes siege mobs after a won invasion.',
  idleBossBarRadius: 'Radius in which the small Core bar shows outside invasions.',
  bossFightsEnabled: 'Whether boss waves happen.',
  bossEveryNWaves: 'A boss appears every N waves.',
  bossOnFinalWave: 'Always adds a boss on the last wave.',
  giantZombieScale: 'Size of the Giant Zombie.',
  bossDamageMultiplier: 'Boss damage multiplier.',
  bossHealthPerStageMultiplier: 'Extra boss health per stage above 1.',
  giantZombieBossHealth: 'Giant Zombie health.',
  ravagerBossHealth: 'Ravager Boss health.',
  witherSkeletonBossHealth: 'Wither Skeleton Champion health.',
  warlordBossHealth: 'Warlord health.',
  siegeColossusBossHealth: 'Siege Colossus health.',
  stormWyvernBossHealth: 'Storm Wyvern health.',
  customBossesEnabled: 'Adds the Warlord, Siege Colossus and Storm Wyvern to the boss rotation.',
  stormWyvernFromStage: 'From this stage on the last wave ends with the Storm Wyvern.',
  bossFightSound: 'Sound played when a boss appears.',
  milestoneBossFightsEnabled: 'Enables the extra boss fights from `bossMilestones`.',
  bossModifiersEnabled: 'Lets bosses roll a modifier.',
  bossModifierFromStage: 'First stage with modifiers.',
  bossModifierFromInfinityLevel: 'First Infinity level with modifiers.',
  bossModifierChance: 'Chance of a modifier.',
  bossModifierChancePerStage: 'Extra chance per stage.',
  bossModifierChancePerInfinityLevel: 'Extra chance per Infinity level.',
  bossModifierMaxChance: 'Cap of that chance.',
  bossModifierEnragedDamageMultiplier: 'Enraged: damage multiplier.',
  bossModifierEnragedSpeedMultiplier: 'Enraged: speed multiplier.',
  bossModifierShieldedHealthMultiplier: 'Shielded: health multiplier.',
  bossModifierShieldedArmorBonus: 'Shielded: bonus armor.',
  bossModifierRegenIntervalSeconds: 'Regenerating: seconds between heals.',
  bossModifierRegenPercent: 'Regenerating: share of health healed.',
  bossModifierSummonerIntervalSeconds: 'Summoner: seconds between summons.',
  bossModifierSummonCount: 'Summoner: mobs per summon.',
  bossModifierMaxSummonsAlive: 'Summoner: most summons alive.',
  bossModifierExplosiveTntCount: 'Explosive: TNT on death.',
  bossModifierExplosiveTntRadius: 'Explosive: TNT spread.',
  bossModifierExplosiveTntFuseTicks: 'Explosive: fuse in ticks.',
  invasionEventsEnabled: 'Whether invasion events roll.',
  invasionEventFromStage: 'First stage with events.',
  invasionEventFromInfinityLevel: 'First Infinity level with events.',
  invasionEventFromWave: 'First wave with events.',
  invasionEventChance: 'Chance of an event per wave.',
  invasionEventChancePerStage: 'Extra chance per stage.',
  invasionEventChancePerInfinityLevel: 'Extra chance per Infinity level.',
  invasionEventMaxChance: 'Cap of that chance.',
  bloodMoonUndeadChance: 'Blood Moon: chance per mob to be undead.',
  bloodMoonHealthMultiplier: 'Blood Moon: health multiplier.',
  bloodMoonDamageMultiplier: 'Blood Moon: damage multiplier.',
  darkFogHealthMultiplier: 'Dark Fog: health multiplier.',
  darkFogEffectIntervalSeconds: 'Dark Fog: seconds between Darkness pulses.',
  darkFogEffectDurationSeconds: 'Dark Fog: Darkness duration.',
  skyAttackPhantomChance: 'Sky Attack: chance per mob to be a Phantom.',
  skyAttackExtraPhantoms: 'Sky Attack: extra Phantoms allowed.',
  siegeBreakerRavagerChance: 'Siege Breaker: Ravager chance.',
  siegeBreakerVindicatorChance: 'Siege Breaker: Vindicator chance.',
  siegeBreakerCoreDamageMultiplier: 'Siege Breaker: Core damage multiplier.',
  arrowRainRangedChance: 'Arrow Rain: ranged mob chance.',
  eliteSurgeBonusChance: 'Elite Surge: extra Elite chance.',
  sapperRaidChance: 'Sapper Raid: chance per mob to be a Sapper.',
  shamanRitesChance: 'Shaman Rites: chance per mob to be a Siege Shaman.',
  ironMarchChance: 'Iron March: chance per mob to be a Shield Bearer or Battering Ram.',
  generateThreatOnlyWhenTeamOnline: 'Threat only rises while a team member is online.',
  requireOwnerOnlineToStart: 'The owner must be online for an invasion to start.',
  requireManagerOnlineToStart: 'A manager must be online for an invasion to start.',
  pausePendingIfBelowMinPlayers: 'Pauses a pending invasion below the minimum player count.',
  pausePendingIfOwnerOffline: 'Pauses a pending invasion while the owner is offline.',
  pausePendingIfManagerOffline: 'Pauses a pending invasion while no manager is online.',
  pauseActiveInvasionIfNoTeamOnline: 'Freezes a running invasion when the whole team is offline.',
  threatPointsRequired: 'Threat needed before an invasion is prepared.',
  passiveThreatPointsPerMinute: 'Threat per minute while the team is online in the dimension.',
  threatPointsPerNearbyMemberPerMinute: 'Extra Threat per minute for each member inside the base.',
  threatPointsPerDifficultyPerMinute: 'Extra Threat per minute and stage.',
  pendingInvasionMinDelaySeconds: 'Shortest delay between full Threat and the invasion.',
  pendingInvasionMaxDelaySeconds: 'Longest delay between full Threat and the invasion.',
  coreRepairPerIronIngot: 'Core HP repaired by an Iron Ingot.',
  coreRepairPerDiamond: 'Core HP repaired by a Diamond.',
  coreHealPerClearedWave: 'Core HP healed after each cleared wave.',
  coreMaxHealthIncreasePerStageWin: 'Extra maximum Core HP after winning a stage.',
  coreDestructionTntRadius: 'Spread of the TNT when the Core is destroyed.',
  coreDestructionTntCount: 'Amount of that TNT.',
  coreDestructionTntFuseTicks: 'Fuse of that TNT in ticks.',
  countSilverfishThreat: 'Whether Silverfish kills add Threat, off to stop farms.',
  requireCoreAccessToStart: 'An invasion needs a walkable route to the Core.',
  coreOpenRadius: 'Smallest distance a route must reach.',
  coreRequiredOpenDirections: 'Sides of the Core that need such a route.',
  coreAccessScanRadius: 'How far the walkable route check looks. Air does not count as a route.',
  coreUnreachableGraceSeconds: 'Seconds a sealed Core is tolerated during an invasion.',
  coreUnreachableDamagePerSecond: 'Core damage per second while it is sealed. `0` turns this off.',
  defaultMinPlayersToStart: 'Team members needed online on a new base. Change it per base with `/siege minplayers`.',
  mobCoreDamageBase: 'Core damage per mob hit before the stage is added.',
  mobCoreAttackCooldownTicks: 'Ticks between mob hits on the Core.',
  waveRewardEmeralds: 'Emeralds per cleared wave.',
  waveRewardXp: 'Experience per cleared wave.',
  siegeTokensEnabled: 'Whether Siege Tokens exist.',
  waveRewardSiegeTokens: 'Tokens per cleared wave.',
  rewardSiegeTokensPerStage: 'Final Tokens per stage.',
  rewardSiegeTokensPerInfinityLevel: 'Final Tokens per Infinity level.',
  rewardBonusTokensPerBossKill: 'Bonus Tokens per boss.',
  rewardBonusTokensPerEliteKill: 'Bonus Tokens per Elite.',
  rewardBonusTokensPerEventWave: 'Bonus Tokens per event wave.',
  rewardCoreHpBonusThreshold: 'Core health share needed for the HP bonus.',
  rewardCoreHpBonusTokens: 'Bonus Tokens for ending above that share.',
  rewardStashEnabled: 'Stores rewards in the Core until claimed.',
  giveRewardEmeralds: 'Hands out emeralds and experience after a won invasion.',
  rewardEmeraldsPerDifficulty: 'Emeralds per stage after a won invasion.',
  rewardXpPerDifficulty: 'Experience per stage after a won invasion.',
  allowAnyTeamMemberClaimRewards: 'Every team member may claim the rewards.',
};

function describe(field) {
  if (EXACT[field.name]) return EXACT[field.name];
  let m;
  if ((m = field.name.match(/^upgrade(\w+?)(MaxLevel|BaseCost|CostStep)$/)) && LABELS[m[1]]) {
    return `${LABELS[m[1]]}: ${{ MaxLevel: 'highest level', BaseCost: 'Tokens for the first level', CostStep: 'extra Tokens per further level' }[m[2]]}.`;
  }
  if ((m = field.name.match(/^defenseShop(\w+?)(Cost|Count)$/)) && SHOP[m[1]]) {
    return m[2] === 'Cost' ? `Tokens for one purchase of ${SHOP[m[1]]}.` : `${SHOP[m[1]]} per purchase.`;
  }
  if ((m = field.name.match(/^threat(\w+)Kill$/))) return `Threat for killing ${m[1] === 'GenericMonster' ? 'any other monster' : `a ${SPLIT(m[1])}`} near the base.`;
  if ((m = field.name.match(/^threat(\w+)(Ore|Debris)$/))) return `Threat for mining ${SPLIT(m[1])} ${m[2].toLowerCase()} near the base.`;
  return null;
}

const SECTIONS = [
  ['General', /^(baseRadius|minSpawn|maxSpawn|coreMaxHealth|secondsB|serverLanguage|messageInterval|autoIncrease|showThreat|despawn|idleBoss|leaderboard)/],
  ['Core access', /^(requireCoreAccess|coreOpen|coreRequiredOpen|coreAccess|coreUnreachable)/],
  ['Infinity Mode', /^(allowInfinity|infinity|maxInfinity)/],
  ['Threat', /^(threat|passiveThreat|pendingInvasion|countSilverfish|generateThreat)/],
  ['Offline protection', /^(requireOwner|requireManager|pause|defaultMinPlayers)/],
  ['Waves', /^(waveMob|ravager|evoker|phantom|maxPhantoms|flying|siegeMob|preventSiege|preventFluid|reattach|skipCustom|mobCore)/],
  ['Siege Core monsters', /^(siegeMonster|sapper|harrier|maxHarriers|shieldBearer|shaman|maxShamans|batteringRam|maxBatteringRams)/],
  ['Elites', /^(elite(?!Ward|Surge)|maxElite|flameElite)/],
  ['Bosses', /^(boss(?!Modifier|Rush)|giantZombie|ravagerBoss|witherSkeletonBoss|warlordBoss|siegeColossusBoss|stormWyvern|customBosses|milestone)/],
  ['Boss modifiers', /^bossModifier/],
  ['Invasion events', /^(invasionEvent|bloodMoon|darkFog|skyAttack|siegeBreaker|arrowRain|eliteSurge|sapperRaid|shamanRites|ironMarch|enhancedInvasion|eventCombination|bossRush)/],
  ['Defense blocks', /^(defenseBlock|defenseTrap|spikeTrap|slowTrap|flameTrap|frostTotem|repairPylon|ballista|skyGuard|warHorn)/],
  ['Core upgrades', /^(coreUpgrades|upgrade|coreArmor|threatStabilizer|repairEfficiency|airDefense|rewardBooster|emergencyShield|coreRegeneration|waveDelay|eliteWard|shieldDome|turretCalibration|shockwave)/],
  ['Defense shop', /^defenseShop/],
  ['Core level and repair', /^(coreLevel|coreXp|coreRepair|coreHeal|coreMaxHealthIncrease|coreDestruction)/],
  ['Rewards', /^(waveReward|siegeTokens|reward|allowAnyTeam|giveReward)/],
  ['Custom mobs', /^(custom(?!Bosses)|maxCustom)/],
];

const used = new Set();
let config = `# Configuration

The file is \`config/siegecore/config.json\`. It is written on the first start. New settings from an update are added with their default values.

Times are in seconds unless the setting name ends in \`Ticks\`; 20 ticks are one second. Chances go from \`0.0\` to \`1.0\`.

**Contents:** ${SECTIONS.map(([name]) => `[${name}](#${name.toLowerCase().replace(/ /g, '-')})`).join(' · ')}
`;
for (const [name, pattern] of SECTIONS) {
  const rows = fields.filter((f) => !used.has(f.name) && pattern.test(f.name));
  if (rows.length === 0) continue;
  config += `\n## ${name}\n\n| Setting | Default | What it does |\n|---|---|---|\n`;
  for (const field of rows) {
    used.add(field.name);
    const text = describe(field);
    if (!text) throw new Error(`no description for ${field.name}`);
    config += `| \`${field.name}\` | \`${field.value}\` | ${text} |\n`;
  }
}
const missing = fields.filter((f) => !used.has(f.name)).map((f) => f.name);
if (missing.length) throw new Error(`settings without a section: ${missing.join(', ')}`);
config += `
## Lists

These settings hold lists; their format is on [Compatibility and API](Compatibility-and-API):

| Setting | Holds |
|---|---|
| \`customInvasionMobs\` | Extra mobs and bosses from other mods |
| \`bossMilestones\` | Extra boss fights on specific levels and waves |
| \`giant_zombie_loot\`, \`ravager_loot\`, \`wither_skeleton_loot\` | Loot of the vanilla-based bosses |
| \`invasion_reward_loot\` | Items in the final reward |
| \`infinity_reward_loot\` | Extra items in the final reward of Infinity invasions |
`;
fs.writeFileSync(path.join(WIKI, 'Configuration.md'), config);
console.log(`Recipes and Configuration written, ${fields.length} settings documented`);
