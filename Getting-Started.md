# Getting Started

## Your first base

1. **Craft a <img src="images/blocks/siege_core.png" width="24" align="middle"> Siege Core** from eight Diamond Blocks and a Redstone Block, see [Recipes](Recipes#siege-core).
2. **Place it** near the center of the base you want to defend. Placing it registers the base to you.
3. **Right-click it** to open the Core menu. Team, Threat, rewards and upgrades are all here.
4. **Keep a path open.** Enemies must be able to walk to the Core. See [Keep a walkable path](The-Siege-Core#keep-a-walkable-path).
5. **Build your defense.** Put [barricades and traps](Defense-Blocks) along the route you expect enemies to take.

Playing alone? Lower the required players first:

```mcfunction
/siege minplayers 1
```

## How an invasion starts

Your activity near the Core raises its **Threat**. When the bar is full, an invasion is prepared and starts after a delay of 15 minutes by default. You can also start one right away:

```mcfunction
/siege start
```

More on this under [Invasions](Invasions).

## Surviving

- Siege mobs march on the **Core**. They only turn on attackers for a short time.
- Watch the HUD on the right: it shows the wave, the Core's health and the remaining enemies.
- Repair the Core during the fight by right-clicking it with an <img src="images/vanilla/iron_ingot.png" width="20" align="middle"> Iron Ingot or a <img src="images/vanilla/diamond.png" width="20" align="middle"> Diamond.
- Kill [Sappers](Monsters#sapper) before they reach your traps and [Siege Shamans](Monsters#siege-shaman) before they heal the wave.

## After the fight

Open the Core and claim your rewards. Spend your Siege Tokens on [upgrades and new defenses](Upgrades-and-Shop), then raise the stage for bigger rewards:

```mcfunction
/siege setdifficulty 2
```

If the Core is destroyed, the invasion fails, and the Core explodes.
