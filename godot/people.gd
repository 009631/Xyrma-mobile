extends Node3D
# Прохожие гуляют вокруг кварталов и отпрыгивают от машины. Здесь же фигурка игрока.

const CELL := 70.0
const HALF := 210.0
const SIDE := 25.5       # расстояние от центра квартала до тротуара
const COUNT := 24

var list: Array[Dictionary] = []
var rng := RandomNumberGenerator.new()
var meshes := {}
var walls: Array[Rect2] = []

func box(size: Vector3, color: Color) -> BoxMesh:
	var key := [size, color]
	if not meshes.has(key):
		var m := StandardMaterial3D.new()
		m.albedo_color = color
		var b := BoxMesh.new()
		b.size = size
		b.material = m
		meshes[key] = b
	return meshes[key]

func piece(parent: Node3D, mesh: Mesh, at: Vector3) -> void:
	var n := MeshInstance3D.new()
	n.mesh = mesh
	n.position = at
	parent.add_child(n)

# человек смотрит вдоль +X; ноги и руки на шарнирах
func figure(shirt: Color, pants: Color) -> Node3D:
	var root := Node3D.new()
	var skin := Color(0.85, 0.64, 0.5)
	piece(root, box(Vector3(0.28, 0.62, 0.46), shirt), Vector3(0, 1.17, 0))
	piece(root, box(Vector3(0.28, 0.28, 0.28), skin), Vector3(0, 1.66, 0))
	piece(root, box(Vector3(0.3, 0.1, 0.3), Color(0.15, 0.1, 0.07)), Vector3(-0.01, 1.82, 0))
	var limbs := []
	for side in [-1.0, 1.0]:
		var leg := Node3D.new()
		leg.position = Vector3(0, 0.86, side * 0.12)
		piece(leg, box(Vector3(0.2, 0.86, 0.19), pants), Vector3(0, -0.43, 0))
		root.add_child(leg)
		var arm := Node3D.new()
		arm.position = Vector3(0, 1.45, side * 0.31)
		piece(arm, box(Vector3(0.15, 0.6, 0.13), shirt), Vector3(0, -0.28, 0))
		root.add_child(arm)
		limbs.append_array([[leg, side], [arm, -side]])
	root.set_meta("limbs", limbs)
	return root

func pose(f: Node3D, phase: float, amount: float) -> void:
	for l in f.get_meta("limbs"):
		l[0].rotation.z = sin(phase) * amount * l[1]

func corner(c: Vector2, i: int) -> Vector2:
	return c + [Vector2(-1, -1), Vector2(1, -1), Vector2(1, 1), Vector2(-1, 1)][posmod(i, 4)] * SIDE

func _ready() -> void:
	rng.seed = 23
	var shirts := [Color("c94f4f"), Color("4f7ac9"), Color("e0c14a"), Color("5aa56b"), Color("dcdcdc"), Color("8a5ab5")]
	var pants := [Color("2b2f3a"), Color("4a3b2a"), Color("334766")]
	while list.size() < COUNT:
		var i := rng.randi_range(0, 5)
		var j := rng.randi_range(0, 5)
		if (i == 2 or i == 3) and (j == 2 or j == 3):
			continue
		var p := {"block": Vector2(-HALF + CELL * (i + 0.5), -HALF + CELL * (j + 0.5)), "next": rng.randi() % 4,
			"dir": 1 if rng.randf() < 0.5 else -1, "speed": rng.randf_range(1.0, 1.7), "phase": rng.randf() * TAU,
			"off": Vector2.ZERO,
			"down": 0.0, "fly": Vector2.ZERO}
		p.pos = corner(p.block, p.next - p.dir).lerp(corner(p.block, p.next), rng.randf())
		p.model = figure(shirts[rng.randi() % shirts.size()], pants[rng.randi() % pants.size()])
		add_child(p.model)
		list.append(p)

# не даёт пройти сквозь стену
func outside(p: Vector2) -> Vector2:
	for r in walls:
		var g: Rect2 = r.grow(0.45)
		if g.has_point(p):
			var push := [Vector2(g.position.x, p.y), Vector2(g.end.x, p.y), Vector2(p.x, g.position.y), Vector2(p.x, g.end.y)]
			push.sort_custom(func(m, n): return m.distance_squared_to(p) < n.distance_squared_to(p))
			p = push[0]
	return p

# возвращает true, если кого-то сбили
func step(dt: float, car: Vector2, car_speed: float, heading := 0.0, walker := Vector2.INF) -> bool:
	var bumped := false
	var f := Vector2.from_angle(heading)
	for p in list:
		var to: Vector2 = corner(p.block, p.next)
		var at: Vector2 = p.pos + p.off
		var near: Vector2 = car + f * clampf((at - car).dot(f), -1.8, 1.8)
		var dir: Vector2 = (to - p.pos).normalized()
		var model: Node3D = p.model
		if p.down > 0:     # упал, лежит и встаёт
			p.down -= dt
			p.off = outside(at + p.fly * dt) - p.pos
			p.fly *= exp(-dt * 3.5)
			var lie := clampf(minf((3.0 - p.down) * 5.0, p.down * 1.6), 0, 1)
			model.rotation.z = lie * 1.5
			model.position = Vector3(p.pos.x + p.off.x, 0.16 + lie * 0.15, p.pos.y + p.off.y)
			pose(model, p.phase, 0.0)
			continue
		if car_speed > 4.0 and at.distance_to(near) < 1.25:
			p.down = 3.0
			p.fly = (f * car_speed * 0.55 + (at - near).normalized() * 3.0)
			bumped = true
			continue
		var scared: bool = car_speed > 3 and at.distance_to(car) < 6.0
		var meet: bool = walker != Vector2.INF and at.distance_to(walker) < 2.2
		var look := dir
		if scared:   # отбегает вбок от машины
			var side := f.orthogonal() * (1.0 if (at - car).dot(f.orthogonal()) >= 0 else -1.0)
			p.off = (p.off + side * 4.5 * dt).limit_length(5.0)
			look = side
			p.phase += dt * 14.0
		elif meet:   # остановился, смотрит на игрока и отступает
			look = (walker - at).normalized()
			if at.distance_to(walker) < 1.0:
				p.off -= look * 2.5 * dt
		else:
			p.pos = p.pos.move_toward(to, p.speed * dt)
			if p.pos.distance_to(to) < 0.1:
				p.next = posmod(p.next + p.dir, 4)
			p.off = p.off.move_toward(Vector2.ZERO, 1.5 * dt)
			p.phase += dt * p.speed * 4.5
		p.off = outside(p.pos + p.off) - p.pos
		at = p.pos + p.off
		model.position = Vector3(at.x, 0.16, at.y)
		model.rotation = Vector3(0, -look.angle(), 0)
		pose(model, p.phase, 0.0 if meet and not scared else (1.0 if scared else 0.6))
	return bumped
