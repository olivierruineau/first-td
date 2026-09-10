extends Node

const SOUNDS := {
	"shoot": preload("res://assets/audio/shoot.wav"),
	"impact": preload("res://assets/audio/impact.wav"),
	"victory": preload("res://assets/audio/victory.wav"),
	"defeat": preload("res://assets/audio/defeat.wav"),
}

const POOL_SIZE := 8

var _players: Array[AudioStreamPlayer] = []


func _ready() -> void:
	for _i in POOL_SIZE:
		var player := AudioStreamPlayer.new()
		add_child(player)
		_players.append(player)


func play(sound_name: String) -> void:
	var stream: AudioStream = SOUNDS.get(sound_name)
	if stream == null:
		return
	for player in _players:
		if not player.playing:
			player.stream = stream
			player.play()
			return
	_players[0].stream = stream
	_players[0].play()
