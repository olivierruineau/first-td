extends RefCounted
class_name WaveTable

## Génère une table de vagues raisonnable à partir de quelques paramètres,
## pour ne pas avoir à écrire une vague à la main pour chaque niveau futur
## (§ factorisation création de niveau). Les niveaux 1-5 gardent leur
## tableau `waves` écrit à la main (déjà équilibré et passé dans la matrice
## de playtest) — ce générateur est un point de départ raisonnable pour la
## suite, pas un remplacement rétroactif ni un oracle d'équilibrage : à
## ajuster/surcharger au cas par cas comme les 5 premiers l'ont été.
##
## `params` ne surcharge que ce qu'on lui donne (`Dictionary.get` avec valeur
## par défaut) ; `level_id` sert de référence pour l'échelle globale de
## difficulté quand une clé n'est pas fournie.
##
## Clés reconnues (toutes optionnelles) : count, base_hp, hp_growth,
## base_speed, speed_growth, base_count, count_growth, base_gold,
## gold_growth_every, base_interval, interval_floor, base_delay,
## delay_between, fast_wave_index (-1 pour aucune), fast_speed_mult,
## fast_hp_mult, boss_wave_indices (Array, vide pour aucun),
## boss_hp_multiplier, boss_gold_multiplier, boss_diamonds, lives_cost_step.
static func generate(params: Dictionary, level_id: int) -> Array[Dictionary]:
	var count: int = params.get("count", level_id + 3)
	var base_hp: float = params.get("base_hp", 8.0 + level_id * 4.0)
	var hp_growth: float = params.get("hp_growth", 1.28)
	var base_speed: float = params.get("base_speed", 68.0 + level_id * 2.0)
	var speed_growth: float = params.get("speed_growth", 2.0)
	var base_count: int = params.get("base_count", 6 + level_id)
	var count_growth: float = params.get("count_growth", 1.0)
	var base_gold: int = params.get("base_gold", 5)
	var gold_growth_every: int = params.get("gold_growth_every", 3)
	var base_interval: float = params.get("base_interval", 1.3)
	var interval_floor: float = params.get("interval_floor", 0.9)
	var base_delay: float = params.get("base_delay", 5.0)
	var delay_between: float = params.get("delay_between", 22.0)
	var boss_wave_indices: Array = params.get("boss_wave_indices", [2] if count >= 2 else [])
	var default_fast_index := -1
	if count >= 5:
		default_fast_index = count - 2
		if default_fast_index in boss_wave_indices:
			default_fast_index = count - 1
	var fast_wave_index: int = params.get("fast_wave_index", default_fast_index)
	var fast_speed_mult: float = params.get("fast_speed_mult", 1.5)
	var fast_hp_mult: float = params.get("fast_hp_mult", 0.7)
	var boss_hp_multiplier: float = params.get("boss_hp_multiplier", 5.5)
	var boss_gold_multiplier: float = params.get("boss_gold_multiplier", 3.0)
	var boss_diamonds: int = params.get("boss_diamonds", 10 + level_id * 2)
	var lives_cost_step: int = params.get("lives_cost_step", 3)

	var waves: Array[Dictionary] = []
	for i in range(1, count + 1):
		var is_fast := i == fast_wave_index
		var hp: float = base_hp * pow(hp_growth, i - 1) * (fast_hp_mult if is_fast else 1.0)
		var speed: float = (base_speed + speed_growth * (i - 1)) * (fast_speed_mult if is_fast else 1.0)
		var wave: Dictionary = {
			"count": int(round(base_count + count_growth * (i - 1))),
			"interval": 0.85 if is_fast else maxf(interval_floor, base_interval - 0.05 * (i - 1)),
			"delay": base_delay if i == 1 else delay_between,
			"hp": hp,
			"speed": speed,
			"gold": base_gold + int((i - 1) / gold_growth_every),
			"lives_cost": 1 if is_fast else 1 + int((i - 1) / lives_cost_step),
		}
		if is_fast:
			wave["type"] = "fast"
		if i in boss_wave_indices:
			wave["boss"] = {
				"hp": hp * boss_hp_multiplier,
				"speed": 55.0,
				"gold": int(wave["gold"] * boss_gold_multiplier),
				"lives_cost": 2,
				"diamonds": boss_diamonds,
				"delay_after": 2.0,
			}
		waves.append(wave)
	return waves
