extends Control
# Сенсорные кнопки, спидометр и очки дрифта.

var held := {}            # палец -> кнопка
var speed := 0
var score := 0
var best := 0
var combo := 0.0
var fps := 0
var muted := false

func buttons() -> Dictionary:
	var s := size
	return {
		"left": [Vector2(120, s.y - 130), 78.0], "right": [Vector2(300, s.y - 130), 78.0],
		"gas": [Vector2(s.x - 120, s.y - 150), 92.0], "brake": [Vector2(s.x - 300, s.y - 100), 72.0],
		"hand": [Vector2(s.x - 285, s.y - 270), 62.0],
	}

func mute_at() -> Vector2:
	return Vector2(size.x - 70, 100)

func which(p: Vector2) -> String:
	var found := ""
	var best_d := 1.35
	for k in buttons():
		var b: Array = buttons()[k]
		var d: float = p.distance_to(b[0]) / b[1]
		if d < best_d:
			best_d = d
			found = k
	return found

func _input(e: InputEvent) -> void:
	if e is InputEventScreenTouch:
		if e.pressed and e.position.distance_to(mute_at()) < 48:
			muted = not muted
			AudioServer.set_bus_mute(0, muted)
		elif e.pressed:
			held[e.index] = which(e.position)
		else:
			held.erase(e.index)
	elif e is InputEventScreenDrag:
		held[e.index] = which(e.position)

func down(k: String) -> bool:
	return k in held.values()

func _process(_dt: float) -> void:
	queue_redraw()

func text(t: String, at: Vector2, px: int, c := Color.WHITE) -> void:
	var f := get_theme_default_font()
	var w := f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, px).x
	draw_string_outline(f, at - Vector2(w / 2, 0), t, HORIZONTAL_ALIGNMENT_LEFT, -1, px, 8, Color(0, 0, 0, 0.6))
	draw_string(f, at - Vector2(w / 2, 0), t, HORIZONTAL_ALIGNMENT_LEFT, -1, px, c)

func _draw() -> void:
	var labels := {"left": "◀", "right": "▶", "gas": "ГАЗ", "brake": "ТОРМОЗ", "hand": "РУЧНИК"}
	for k in buttons():
		var b: Array = buttons()[k]
		draw_circle(b[0], b[1], Color(1, 1, 1, 0.38) if down(k) else Color(0, 0, 0, 0.32))
		draw_arc(b[0], b[1], 0, TAU, 48, Color(1, 1, 1, 0.55), 3, true)
		text(labels[k], b[0] + Vector2(0, 10), 40 if k in ["left", "right"] else 24)
	text("%d км/ч" % speed, Vector2(size.x / 2, size.y - 30), 44)
	if combo > 0:
		text("ДРИФТ  %d" % int(combo), Vector2(size.x / 2, 90), 52, Color(1, 0.75, 0.2))
	text("Очки: %d   Рекорд: %d" % [score, best], Vector2(170, 40), 24)
	draw_circle(mute_at(), 40, Color(0, 0, 0, 0.32))
	draw_arc(mute_at(), 40, 0, TAU, 40, Color(1, 1, 1, 0.55), 3, true)
	text("тихо" if muted else "звук", mute_at() + Vector2(0, 7), 22, Color(1, 0.5, 0.4) if muted else Color.WHITE)
	text("%d FPS" % fps, Vector2(size.x - 70, 40), 22)
