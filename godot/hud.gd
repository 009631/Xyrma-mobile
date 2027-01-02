extends Control
const Shapes := preload("res://shapes.gd")
# Сенсорные кнопки, спидометр и очки дрифта.

var held := {}            # палец -> кнопка
var speed := 0
var score := 0
var best := 0
var combo := 0.0
var fps := 0
var muted := false
var slider := true       # руль ползунком, иначе две кнопки
var steer_finger := -1
var steer_x := 0.0
var garage := false
var gas_finger := -1
var gas_level := 0.0
var stick_finger := -1
var stick := Vector2.ZERO   # x вправо, y вперёд
var look_finger := -1
var look := 0.0             # свайп камеры
var look_y := 0.0
var shown := 0          # машина на витрине
var owned := [0]
var current := 0
var paint := 0
var bank := 0
var tune := {"motor": 0, "drift": 0, "neon": 0}
const TUNES := [["motor", "Мотор: скорость", 3], ["drift", "Угол, очки +30%", 3], ["neon", "Неон", 1]]
var task := ""
var note := ""
var arrow := INF
var gained := 0.0      # очки дрифта за кадр, для заданий
signal changed
signal door
var foot := false
var can_door := false
var map_me := Vector2.ZERO
var map_dir := 0.0
var map_car := Vector2.ZERO
var map_goal := Vector2.ZERO
var goal_color := Color(1, 0.8, 0.15)
var map_cars: Array = []
var map_police: Array = []
var wanted := 0
var escape := -1.0
var busted := 0.0

func buttons() -> Dictionary:
	var s := size
	if foot:
		return {"jump": [Vector2(s.x - 150, s.y - 150), 92.0]}
	return {
		"left": [Vector2(120, s.y - 130), 78.0], "right": [Vector2(300, s.y - 130), 78.0],
		"brake": [Vector2(s.x - 300, s.y - 100), 72.0], "hand": [Vector2(s.x - 285, s.y - 270), 62.0],
	}

func gas_pad() -> Rect2:
	return Rect2(size.x - 190, size.y - 320, 160, 295)

func gas_value(y: float) -> float:
	return clampf((gas_pad().end.y - 30 - y) / (gas_pad().size.y - 75), 0.08, 1.0)

func gas() -> float:
	return gas_level if gas_finger >= 0 else 0.0

func stick_at() -> Vector2:
	return Vector2(190, size.y - 170)

func stick_value(p: Vector2) -> Vector2:
	var d := (p - stick_at()) / 100.0
	return Vector2(d.x, -d.y).limit_length(1.0)

func release() -> void:
	held.clear()
	steer_finger = -1
	gas_finger = -1
	stick_finger = -1
	look_finger = -1
	stick = Vector2.ZERO

# ползунок газа, джойстик и обзор; true — касание занято
func analog(e: InputEvent) -> bool:
	if e is InputEventScreenTouch:
		if not e.pressed:
			if e.index == gas_finger:
				gas_finger = -1
				return true
			if e.index == stick_finger:
				stick_finger = -1
				stick = Vector2.ZERO
				return true
			if e.index == look_finger:
				look_finger = -1
				return true
			return false
		var p: Vector2 = e.position
		if foot:
			if p.distance_to(stick_at()) < 190:
				stick_finger = e.index
				stick = stick_value(p)
				return true
			var on_button := p.distance_to(mute_at()) < 48 or p.distance_to(garage_at()) < 48 or (can_door and p.distance_to(door_at()) < 52)
			if p.x > size.x / 2 and which(p) == "" and not on_button:
				look_finger = e.index
				return true
		elif not gas_pad().grow(30).has_point(p) and which(p) == "" and not (slider and pad().grow(40).has_point(p)):
			# свободное место экрана: осмотреться, как правым стиком
			if p.distance_to(mute_at()) >= 48 and p.distance_to(garage_at()) >= 48 and not (can_door and p.distance_to(door_at()) < 52):
				look_finger = e.index
				return true
		elif gas_pad().grow(30).has_point(p) and not (can_door and p.distance_to(door_at()) < 52):
			gas_finger = e.index
			gas_level = gas_value(p.y)
			return true
	elif e is InputEventScreenDrag:
		if e.index == gas_finger:
			gas_level = gas_value(e.position.y)
			return true
		if e.index == stick_finger:
			stick = stick_value(e.position)
			return true
		if e.index == look_finger:
			look += e.relative.x
			look_y += e.relative.y
			return true
	return false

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

func door_at() -> Vector2:
	return Vector2(size.x - 70, 200)

# звёзды розыска, мигающая рамка, отсчёт отрыва и ареста
func draw_wanted() -> void:
	var red := fmod(Time.get_ticks_msec() / 250.0, 2.0) < 1.0
	draw_rect(Rect2(Vector2.ZERO, size), Color(1, 0.1, 0.1, 0.55) if red else Color(0.15, 0.3, 1, 0.55), false, 10)
	for i in 3:
		var c := Vector2(size.x / 2 + (i - 1) * 40.0, 108)
		var pts := PackedVector2Array()
		for k in 10:
			pts.append(c + Vector2.from_angle(-PI / 2 + k * PI / 5) * (16.0 if k % 2 == 0 else 7.0))
		draw_colored_polygon(pts, Color(1, 0.85, 0.2) if i < wanted else Color(0, 0, 0, 0.45))
	if busted > 0.05:
		text("АРЕСТ! Уезжай", Vector2(size.x / 2, 250), 34, Color(1, 0.35, 0.3))
		draw_rect(Rect2(size.x / 2 - 120, 262, 240, 14), Color(0, 0, 0, 0.5))
		draw_rect(Rect2(size.x / 2 - 120, 262, 240 * clampf(busted, 0, 1), 14), Color(1, 0.25, 0.2))
	elif escape >= 0:
		text("Отрываешься: %d с" % ceili(escape), Vector2(size.x / 2, 250), 30, Color(0.4, 1, 0.5))

# вся карта: старый город, река с мостами и серпантин; север вверху
func draw_map() -> void:
	var at := Rect2(20, 62, 252, 164)
	var k := at.size.x / 690.0
	var to_map := func(p: Vector2) -> Vector2: return at.get_center() + (p - Vector2(120, 0)) * k
	var area := func(r: Rect2, c: Color) -> void: draw_rect(Rect2(to_map.call(r.position), r.size * k), c)
	draw_rect(at, Color(0.04, 0.05, 0.08, 0.6))
	area.call(Rect2(250, -220, 60, 440), Color(0.15, 0.45, 0.7, 0.7))
	area.call(Rect2(338, -140, 120, 280), Color(0.35, 0.5, 0.3, 0.6))
	var road := Color(1, 1, 1, 0.3)
	for i in 7:
		var c := -210.0 + i * 70.0
		draw_line(to_map.call(Vector2(-210, c)), to_map.call(Vector2(236, c)), road, 2)
		draw_line(to_map.call(Vector2(c, -210)), to_map.call(Vector2(c, 210)), road, 2)
	for x in [236.0, 326.0]:
		draw_line(to_map.call(Vector2(x, -210)), to_map.call(Vector2(x, 210)), road, 2)
	for z in [-70.0, 70.0]:
		draw_line(to_map.call(Vector2(236, z)), to_map.call(Vector2(326, z)), Color(1, 0.6, 0.4, 0.8), 3)
	var snake := PackedVector2Array([to_map.call(Vector2(326, 125))])
	for i in 5:
		var x := 350.0 + 24.0 * i
		var first := 123.0 if i % 2 == 0 else -123.0
		snake.append(to_map.call(Vector2(x, first)))
		snake.append(to_map.call(Vector2(x, -first)))
	draw_polyline(snake, Color(1, 0.9, 0.5, 0.6), 2)
	area.call(Rect2(-66, -66, 132, 132), Color(1, 1, 1, 0.16))
	for p in map_cars:
		draw_circle(to_map.call(p), 2.0, Color(0.6, 0.75, 1.0))
	var blink := fmod(Time.get_ticks_msec() / 250.0, 2.0) < 1.0
	for p in map_police:
		draw_circle(to_map.call(p), 4.5, Color(1, 0.2, 0.2) if blink else Color(0.3, 0.45, 1))
	if foot:
		draw_circle(to_map.call(map_car), 5, Color(0.3, 0.6, 1.0))
	draw_circle(to_map.call(map_goal), 6, goal_color)
	var t := Transform2D(map_dir + PI / 2, to_map.call(map_me))
	draw_colored_polygon(PackedVector2Array([t * Vector2(0, -10), t * Vector2(7, 7), t * Vector2(-7, 7)]), Color(1, 0.35, 0.3))

func garage_at() -> Vector2:
	return Vector2(size.x - 180, 100)

func action_rect() -> Rect2:
	return Rect2(size.x / 2 - 170, size.y - 100, 340, 76)

func swatch(i: int) -> Vector2:
	return Vector2(size.x / 2 + (i - 3) * 82.0, size.y - 150)

func tune_rect(i: int) -> Rect2:
	return Rect2(size.x - 350, 150 + i * 62, 326, 52)

func tune_price(i: int) -> int:
	return 5000 if TUNES[i][0] == "neon" else 3000 * (tune[TUNES[i][0]] + 1)

func tap_garage(p: Vector2) -> void:
	if mode_rect().has_point(p):
		slider = not slider
		steer_finger = -1
		changed.emit()
		return
	for i in 3:
		if tune_rect(i).has_point(p):
			var key: String = TUNES[i][0]
			if tune[key] < TUNES[i][2] and bank >= tune_price(i):
				bank -= tune_price(i)
				tune[key] += 1
			changed.emit()
			return
	var cars: Array = Shapes.CARS
	if p.distance_to(Vector2(90, size.y * 0.64)) < 80:
		shown = (shown + cars.size() - 1) % cars.size()
	elif p.distance_to(Vector2(size.x - 90, size.y * 0.64)) < 80:
		shown = (shown + 1) % cars.size()
	elif action_rect().has_point(p):
		if shown in owned:
			current = shown
			garage = false
		elif bank >= cars[shown].price:
			bank -= cars[shown].price
			owned.append(shown)
			current = shown
	else:
		for i in Shapes.COLORS.size():
			if p.distance_to(swatch(i)) < 40:
				paint = i
	changed.emit()

func pad() -> Rect2:
	return Rect2(30, size.y - 210, 400, 170)

func axis() -> float:
	return steer_x if steer_finger >= 0 else 0.0

func pad_value(x: float) -> float:
	var v := clampf((x - pad().get_center().x) / 140.0, -1, 1)
	return signf(v) * pow(absf(v), 1.25)

func mode_rect() -> Rect2:
	return Rect2(24, 24, 280, 56)

func _input(e: InputEvent) -> void:
	if not garage and analog(e):
		return
	if slider and not garage and not foot:
		if e is InputEventScreenTouch:
			if e.pressed and pad().grow(40).has_point(e.position):
				steer_finger = e.index
				steer_x = pad_value(e.position.x)
				return
			if not e.pressed and e.index == steer_finger:
				steer_finger = -1
				return
		elif e is InputEventScreenDrag and e.index == steer_finger:
			steer_x = pad_value(e.position.x)
			return
	if e is InputEventScreenTouch and garage:
		if e.pressed:
			tap_garage(e.position)
	elif e is InputEventScreenDrag and garage:
		pass
	elif e is InputEventScreenTouch and e.pressed and e.position.distance_to(garage_at()) < 48 and wanted == 0:
		garage = true
		shown = current
		release()
		changed.emit()
	elif e is InputEventScreenTouch and e.pressed and can_door and e.position.distance_to(door_at()) < 52:
		release()
		door.emit()
	elif e is InputEventScreenTouch:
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

func draw_garage() -> void:
	var c: Dictionary = Shapes.CARS[shown]
	text("ГАРАЖ", Vector2(size.x / 2, 56), 40)
	text("Очки: %d" % bank, Vector2(size.x / 2, 98), 28, Color(1, 0.75, 0.2))
	text(c.name, Vector2(size.x / 2, 150), 46)
	var stats := [["Разгон", (c.power - 0.7) / 0.8], ["Скорость", (c.top - 30.0) / 34.0], ["Угол дрифта", (c.angle - 0.6) / 0.45]]
	for i in 3:
		var y := 190.0 + i * 34
		text(stats[i][0], Vector2(120, y + 8), 22)
		draw_rect(Rect2(210, y - 8, 200, 16), Color(0, 0, 0, 0.45))
		draw_rect(Rect2(210, y - 8, 200 * clampf(stats[i][1], 0, 1), 16), Color(1, 0.75, 0.2))
	for i in 3:
		var r := tune_rect(i)
		var lvl: int = tune[TUNES[i][0]]
		var full: bool = lvl >= TUNES[i][2]
		draw_rect(r, Color(0.95, 0.6, 0.1, 0.85) if not full and bank >= tune_price(i) else Color(0, 0, 0, 0.55))
		var t: String = "%s %d/%d" % [TUNES[i][1], lvl, TUNES[i][2]]
		text(t + ("  ✓" if full else "  · %d" % tune_price(i)), r.get_center() + Vector2(0, 8), 22)
	draw_rect(mode_rect(), Color(0, 0, 0, 0.55))
	text("Руль: ползунок" if slider else "Руль: кнопки", mode_rect().get_center() + Vector2(0, 8), 24)
	for side in [[90.0, "◀"], [size.x - 90, "▶"]]:
		var at := Vector2(side[0], size.y * 0.64)
		draw_circle(at, 62, Color(0, 0, 0, 0.4))
		text(side[1], at + Vector2(0, 14), 40)
	for i in Shapes.COLORS.size():
		draw_circle(swatch(i), 30, Shapes.COLORS[i])
		draw_arc(swatch(i), 34, 0, TAU, 32, Color.WHITE if i == paint else Color(0, 0, 0, 0.5), 5 if i == paint else 2, true)
	var mine := shown in owned
	var can: bool = mine or bank >= c.price
	draw_rect(action_rect(), Color(0.95, 0.6, 0.1, 0.92) if can else Color(0.2, 0.2, 0.22, 0.85))
	text("ПОЕХАЛИ" if mine else ("КУПИТЬ за %d" % c.price if can else "Нужно %d очков" % c.price), action_rect().get_center() + Vector2(0, 11), 32)

func _draw() -> void:
	if garage:
		draw_garage()
		return
	draw_map()
	if can_door:
		draw_circle(door_at(), 46, Color(0.95, 0.6, 0.1, 0.75))
		text("сесть" if foot else "выйти", door_at() + Vector2(0, 8), 22)
	if wanted == 0:
		draw_circle(garage_at(), 40, Color(0, 0, 0, 0.32))
		draw_arc(garage_at(), 40, 0, TAU, 40, Color(1, 1, 1, 0.55), 3, true)
		text("гараж", garage_at() + Vector2(0, 7), 20)
	else:
		draw_wanted()
	var labels := {"left": "◀", "right": "▶", "brake": "ТОРМОЗ", "hand": "РУЧНИК", "jump": "ПРЫЖОК"}
	if foot:
		draw_circle(stick_at(), 110, Color(0, 0, 0, 0.26))
		draw_arc(stick_at(), 110, 0, TAU, 48, Color(1, 1, 1, 0.4), 3, true)
		draw_circle(stick_at() + Vector2(stick.x, -stick.y) * 75.0, 52, Color(1, 1, 1, 0.45 if stick_finger >= 0 else 0.25))
	else:
		var g := gas_pad()
		draw_rect(g, Color(0, 0, 0, 0.26))
		var h := gas() * (g.size.y - 8)
		draw_rect(Rect2(g.position.x + 4, g.end.y - 4 - h, g.size.x - 8, h), Color(0.95, 0.6, 0.1, 0.5))
		draw_rect(g, Color(1, 1, 1, 0.4), false, 3)
		text("▲", Vector2(g.get_center().x, g.position.y + 45), 34, Color(1, 1, 1, 0.6))
		text("ГАЗ" if gas_finger < 0 else "%d%%" % roundi(gas() * 100), Vector2(g.get_center().x, g.end.y - 40), 30)
	if slider and not foot:
		var r := pad()
		var c := r.get_center()
		draw_rect(r, Color(0, 0, 0, 0.26))
		draw_rect(r, Color(1, 1, 1, 0.4), false, 3)
		text("◀", Vector2(r.position.x + 36, c.y + 12), 34, Color(1, 1, 1, 0.6))
		text("▶", Vector2(r.end.x - 36, c.y + 12), 34, Color(1, 1, 1, 0.6))
		draw_circle(c + Vector2(axis() * 140.0, 0), 56, Color(1, 1, 1, 0.45 if steer_finger >= 0 else 0.25))
	for k in buttons():
		if slider and k in ["left", "right"]:
			continue
		var b: Array = buttons()[k]
		draw_circle(b[0], b[1], Color(1, 1, 1, 0.38) if down(k) else Color(0, 0, 0, 0.32))
		draw_arc(b[0], b[1], 0, TAU, 48, Color(1, 1, 1, 0.55), 3, true)
		text(labels[k], b[0] + Vector2(0, 10), 40 if k in ["left", "right"] else 24)
	if not foot:
		text("%d км/ч" % speed, Vector2(size.x / 2, size.y - 30), 44)
	if combo > 0:
		text("ДРИФТ  %d" % int(combo), Vector2(size.x / 2, 150), 46, Color(1, 0.75, 0.2))
	text("Очки: %d   Рекорд: %d" % [score, best], Vector2(170, 40), 24)
	text(task, Vector2(size.x / 2, 38), 26, Color(1, 0.85, 0.35))
	if note != "":
		text(note, Vector2(size.x / 2, 210), 30)
	if arrow != INF:     # стрелка к цели относительно камеры
		var c := Vector2(size.x / 2, 76)
		var t := Transform2D(arrow, c)
		draw_colored_polygon(PackedVector2Array([t * Vector2(0, -24), t * Vector2(15, 14), t * Vector2(0, 6), t * Vector2(-15, 14)]), goal_color)
	draw_circle(mute_at(), 40, Color(0, 0, 0, 0.32))
	draw_arc(mute_at(), 40, 0, TAU, 40, Color(1, 1, 1, 0.55), 3, true)
	text("тихо" if muted else "звук", mute_at() + Vector2(0, 7), 22, Color(1, 0.5, 0.4) if muted else Color.WHITE)
	text("%d FPS" % fps, Vector2(size.x - 70, 40), 22)
