extends Node3D
# Трафик: машины едут по правой полосе, плавно поворачивают на перекрёстках и тормозят перед помехой.

const Body := preload("res://body.gd")
const Shapes := preload("res://shapes.gd")
const CELL := 70.0
const HALF := 210.0
const LANE := 3.8
const EDGE := 9.0        # где полоса входит в перекрёсток
const COUNT := 14

var cars: Array[Dictionary] = []
var rng := RandomNumberGenerator.new()

func node_pos(n: Vector2i) -> Vector2:
	return Vector2(-HALF + n.x * CELL, -HALF + n.y * CELL)

# площадь в центре оставлена для дрифта
func allowed(n: Vector2i) -> bool:
	return n.x >= 0 and n.x <= 6 and n.y >= 0 and n.y <= 6 and n != Vector2i(3, 3)

# крайние улицы: полоса снаружи тоже помещается до забора
func right(d: Vector2i) -> Vector2:
	return Vector2(-d.y, d.x) * LANE

func lane_start(n: Vector2i, d: Vector2i) -> Vector2:
	return node_pos(n) + Vector2(d) * EDGE + right(d)

func lane_end(n: Vector2i, d: Vector2i) -> Vector2:
	return node_pos(n + d) - Vector2(d) * EDGE + right(d)

# дописывает в путь поворот на следующем перекрёстке и прямой участок за ним
func extend(c: Dictionary) -> void:
	var at: Vector2i = c.node + c.dir
	var choices: Array[Vector2i] = []
	for d in [c.dir, Vector2i(-c.dir.y, c.dir.x), Vector2i(c.dir.y, -c.dir.x)]:
		if allowed(at + d):
			choices.append(d)
	if choices.is_empty():
		choices.append(-c.dir)
	var nd: Vector2i = choices[rng.randi() % choices.size()]
	if choices.has(c.dir) and rng.randf() < 0.5:
		nd = c.dir
	var from := lane_end(c.node, c.dir)
	var to := lane_start(at, nd)
	var mid := (from + to) / 2
	if nd != c.dir and nd != -c.dir:
		mid = node_pos(at) + right(c.dir) + right(nd)
	elif nd == -c.dir:
		mid = node_pos(at) + Vector2(c.dir) * EDGE * 0.6
	for i in range(1, 9):
		var t := i / 8.0
		c.path.append(from.lerp(mid, t).lerp(mid.lerp(to, t), t))
	c.path.append(lane_end(at, nd))
	c.node = at
	c.dir = nd

func mat(col: Color, rough := 0.4, metal := 0.3) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = col
	m.roughness = rough
	m.metallic = metal
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	return m

func block(parent: Node3D, size: Vector3, at: Vector3, m: Material) -> void:
	var mesh := BoxMesh.new()
	mesh.size = size
	mesh.material = m
	var n := MeshInstance3D.new()
	n.mesh = mesh
	n.position = at
	parent.add_child(n)

func model(paint: Material, glass: Material, black: Material, tail: Material) -> Node3D:
	var car := Node3D.new()
	Body.build(car, paint, glass, black, Shapes.CARS[rng.randi() % 3])
	for x in [1.42, -1.38]:
		block(car, Vector3(0.92, 0.46, 1.36), Vector3(x, 0.56, 0), black)
		var tyre := CylinderMesh.new()
		tyre.top_radius = 0.37
		tyre.bottom_radius = 0.37
		tyre.height = 0.3
		tyre.radial_segments = 14
		tyre.material = black
		for z in [-0.86, 0.86]:
			var w := MeshInstance3D.new()
			w.mesh = tyre
			w.rotation.x = PI / 2
			w.position = Vector3(x, 0.37, z)
			car.add_child(w)
	for z in [-0.75, 0.75]:
		block(car, Vector3(0.08, 0.1, 0.42), Vector3(-2.25, 0.8, z), tail)
	return car

func _ready() -> void:
	rng.seed = 11
	var glass := mat(Color(0.08, 0.12, 0.18), 0.1, 0.7)
	var black := mat(Color(0.05, 0.05, 0.06), 0.7, 0.0)
	var tail := mat(Color(1, 0.05, 0.05))
	tail.emission_enabled = true
	tail.emission = Color(1, 0, 0)
	var colors := [Color("e8e8ea"), Color("20242c"), Color("2158b8"), Color("e0a216"), Color("2f7d4f"), Color("8a8f98")]
	var paints := []
	for col in colors:
		paints.append(mat(col, 0.3, 0.4))
	var used := {}
	while cars.size() < COUNT:
		var n := Vector2i(rng.randi_range(0, 6), rng.randi_range(0, 6))
		var d: Vector2i = [Vector2i.RIGHT, Vector2i.LEFT, Vector2i.UP, Vector2i.DOWN][rng.randi() % 4]
		var key := [n, d]
		if not allowed(n) or not allowed(n + d) or used.has(key) or node_pos(n).distance_to(Vector2(-60, 0)) < 80:
			continue
		used[key] = true
		var c := {"node": n, "dir": d, "path": [lane_end(n, d)], "pos": lane_start(n, d).lerp(lane_end(n, d), 0.3),
			"a": Vector2(d).angle(), "v": 0.0, "top": rng.randf_range(8.0, 12.0), "stuck": 0.0, "ghost": 0.0}
		c.model = model(paints[cars.size() % paints.size()], glass, black, tail)
		add_child(c.model)
		cars.append(c)
		place(c)

func place(c: Dictionary) -> void:
	c.model.position = Vector3(c.pos.x, 0, c.pos.y)
	c.model.rotation.y = -c.a

func ahead(c: Dictionary, p: Vector2) -> float:
	var f := Vector2.from_angle(c.a)
	var d: Vector2 = p - c.pos
	var along := d.dot(f)
	return along if along > 0 and absf(d.dot(f.orthogonal())) < 2.6 else INF

func step(dt: float, player: Vector2) -> void:
	for c in cars:
		c.ghost = maxf(0, c.ghost - dt)
		var gap := ahead(c, player)
		if c.ghost == 0:
			for o in cars:
				if not is_same(o, c):
					gap = minf(gap, ahead(c, o.pos))
		var want: float = c.top * clampf((gap - 6.0) / 12.0, 0, 1)
		c.v = move_toward(c.v, want, (16.0 if want < c.v else 5.0) * dt)
		# взаимная блокировка на перекрёстке: через пару секунд проезжаем
		c.stuck = c.stuck + dt if c.v < 0.5 else 0.0
		if c.stuck > 4.0:
			c.ghost = 2.5
			c.stuck = 0.0
		var move: float = c.v * dt
		while move > 0:
			if c.path.size() < 3:
				extend(c)
			var to: Vector2 = c.path[0]
			var dist: float = c.pos.distance_to(to)
			if dist > move:
				c.pos = c.pos.move_toward(to, move)
				break
			c.pos = to
			move -= dist
			c.path.pop_front()
		if c.path.size() < 3:
			extend(c)
		var look: Vector2 = c.path[0] - c.pos
		if look.length() < 1.0:
			look = c.path[1] - c.pos
		c.a = lerp_angle(c.a, look.angle(), minf(1, dt * 9))
		place(c)

# удар игрока о машину: расталкиваем и гасим скорость
func bump(player) -> float:
	var hit := 0.0
	var f := Vector2.from_angle(player.a)
	for c in cars:
		if c.pos.distance_squared_to(player.pos) > 40:
			continue
		var cf := Vector2.from_angle(c.a)
		for po in [1.35, -1.35]:
			for co in [1.35, -1.35]:
				var d: Vector2 = (player.pos + f * po) - (c.pos + cf * co)
				var dist := d.length()
				if dist < 2.0 and dist > 0.001:
					var n := d / dist
					player.pos += n * (2.0 - dist)
					var vel: Vector2 = f * player.v + f.orthogonal() * -player.vl
					var into: float = (vel - cf * c.v).dot(n)
					if into < 0:
						hit = maxf(hit, -into)
						vel -= n * into * 1.2
						player.v = vel.dot(f)
						player.vl = -vel.dot(f.orthogonal()) * 0.6
						c.v = 0.0
						if hit > 5:
							player.drifting = false
	return hit
