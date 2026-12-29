extends Node3D
# Задания: жёлтый столб света — начать. Доставка, гонка по точкам и дрифт в круге.

const CELL := 70.0
const HALF := 210.0
const KINDS := ["Доставка", "Гонка по точкам", "Дрифт в круге"]

var rng := RandomNumberGenerator.new()
var kind := 0
var active := false
var target := Vector2.ZERO
var radius := 6.0
var time_left := 0.0
var left := 0          # сколько точек осталось
var goal := 0.0        # очки дрифта
var got := 0.0
var reward := 0
var done_count := 0
var message := ""
var message_time := 0.0
var beam: MeshInstance3D
var beam_mat: StandardMaterial3D

func _ready() -> void:
	rng.randomize()
	var mesh := CylinderMesh.new()
	mesh.top_radius = 1.0
	mesh.bottom_radius = 1.0
	mesh.height = 1.0
	mesh.cap_top = false
	mesh.cap_bottom = false
	beam_mat = StandardMaterial3D.new()
	beam_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	beam_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	beam_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mesh.material = beam_mat
	beam = MeshInstance3D.new()
	beam.mesh = mesh
	beam.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(beam)
	offer(Vector2(-60, 0))

# перекрёсток не слишком близко и не слишком далеко от точки
func pick(from: Vector2, near: float, far: float) -> Vector2:
	for i in 200:
		var p := Vector2(-HALF + rng.randi_range(0, 6) * CELL, -HALF + rng.randi_range(0, 6) * CELL)
		var d := p.distance_to(from)
		if d >= near and d <= far:
			return p
	return Vector2.ZERO

func show_beam(color: Color, r: float, h: float) -> void:
	radius = r
	beam_mat.albedo_color = color
	beam.scale = Vector3(r, h, r)
	beam.position = Vector3(target.x, h / 2, target.y)

func offer(from: Vector2) -> void:
	active = false
	target = pick(from, 60, 160)
	show_beam(Color(1, 0.8, 0.1, 0.35), 5.0, 14.0)

func say(t: String) -> void:
	message = t
	message_time = 3.5

func start(at: Vector2) -> void:
	active = true
	kind = done_count % 3
	if kind == 0:
		target = pick(at, 180, 340)
		time_left = at.distance_to(target) / 8.0 + 10.0
		reward = 800
		show_beam(Color(0.2, 1, 0.4, 0.35), 6.0, 18.0)
		say("Доставка: успей к зелёной точке")
	elif kind == 1:
		left = 5
		target = pick(at, 70, 150)
		time_left = 60.0
		reward = 1500
		show_beam(Color(0.2, 0.7, 1, 0.35), 7.0, 14.0)
		say("Гонка: 5 точек за минуту")
	else:
		target = Vector2.ZERO     # площадь в центре
		goal = 1500.0
		got = 0.0
		time_left = 45.0
		reward = 1200
		show_beam(Color(1, 0.3, 0.8, 0.16), 45.0, 4.0)
		say("Дрифт: набери 1500 внутри круга на площади")

# возвращает награду, когда задание выполнено
func step(dt: float, p: Vector2, drift_points: float) -> int:
	message_time -= dt
	var inside := p.distance_to(target) < radius
	if not active:
		if inside:
			start(p)
		return 0
	time_left -= dt
	var won := false
	if kind == 0:
		won = inside
	elif kind == 1 and inside:
		left -= 1
		won = left == 0
		if not won:
			target = pick(target, 70, 150)
			show_beam(Color(0.2, 0.7, 1, 0.35), 7.0, 14.0)
	elif kind == 2 and inside:
		got += drift_points
		won = got >= goal
	if won:
		done_count += 1
		say("Готово! +%d" % reward)
		offer(p)
		return reward
	if time_left <= 0:
		say("Не успел. Попробуй ещё раз")
		offer(p)
	return 0

func info(p: Vector2) -> String:
	if not active:
		return "Задание: %s — %d м" % [KINDS[done_count % 3], int(p.distance_to(target))]
	if kind == 0:
		return "Доставка — %d м · %d с" % [int(p.distance_to(target)), ceili(time_left)]
	if kind == 1:
		return "Точек: %d — %d м · %d с" % [left, int(p.distance_to(target)), ceili(time_left)]
	return "Дрифт %d / %d · %d с" % [int(got), int(goal), ceili(time_left)]
