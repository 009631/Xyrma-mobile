extends Node3D
# Полиция: патруль, розыск до трёх звёзд, погоня по дорогам, арест и отрыв.

const Body := preload("res://body.gd")
const Shapes := preload("res://shapes.gd")
const Area := preload("res://area.gd")
const ESCAPE := 8.0      # столько секунд надо не попадаться на глаза

var walls: Array[Rect2] = []
var nodes: Array[Vector2] = []
var links: Array = []
var cars: Array[Dictionary] = []
var stars := 0
var heat := 0.0
var timer := 0.0
var lost := 0.0
var busted := 0.0
var calm := 3.0          # после погони пару секунд ни за что не цепляются
var clock := 0.0
var rng := RandomNumberGenerator.new()

func add_node(p: Vector2) -> int:
	nodes.append(p)
	links.append([])
	return nodes.size() - 1

func link(a: int, b: int) -> void:
	links[a].append(b)
	links[b].append(a)

# дорожный граф: старый город, набережные, мосты и серпантин
func graph() -> void:
	var town := {}
	for i in 7:
		for j in 7:
			town[Vector2i(i, j)] = add_node(Vector2(-210 + i * 70, -210 + j * 70))
	for i in 7:
		for j in 7:
			if i < 6:
				link(town[Vector2i(i, j)], town[Vector2i(i + 1, j)])
			if j < 6:
				link(town[Vector2i(i, j)], town[Vector2i(i, j + 1)])
	var west := []
	for j in 7:
		west.append(add_node(Vector2(236, -210 + j * 70)))
		link(west[j], town[Vector2i(6, j)])
		if j > 0:
			link(west[j], west[j - 1])
	var east := {}
	var last := -1
	for z in [-180.0, -70.0, 0.0, 70.0, 125.0, 180.0]:
		east[z] = add_node(Vector2(326, z))
		if last >= 0:
			link(east[z], last)
		last = east[z]
	link(west[2], east[-70.0])
	link(west[4], east[70.0])
	last = east[125.0]
	for i in 5:
		var x := 350.0 + 24.0 * i
		var first := 123.0 if i % 2 == 0 else -123.0
		for z in [first, -first]:
			var n := add_node(Vector2(x, z))
			link(n, last)
			last = n

func _ready() -> void:
	rng.seed = 5
	graph()

func clear_line(a: Vector2, b: Vector2) -> bool:
	var parts := ceili(a.distance_to(b) / 2.5)
	var box := Rect2(a, Vector2.ZERO).expand(b).grow(1.0)
	var near := walls.filter(func(r): return r.intersects(box))
	for i in range(1, parts):
		var p := a.lerp(b, float(i) / parts)
		for r in near:
			if r.grow(0.6).has_point(p):
				return false
	return true

func nearest(p: Vector2) -> int:
	var order := range(nodes.size())
	var h := Area.height(p)
	order.sort_custom(func(m, n): return nodes[m].distance_squared_to(p) + absf(Area.height(nodes[m]) - h) * 900.0 < nodes[n].distance_squared_to(p) + absf(Area.height(nodes[n]) - h) * 900.0)
	for k in 8:
		if clear_line(p, nodes[order[k]]):
			return order[k]
	return order[0]

func path(from: Vector2, to: Vector2) -> Array:
	var a := nearest(from)
	var b := nearest(to)
	var came := {b: -1}     # поиск от цели, чтобы путь читался с начала
	var queue := [b]
	while not queue.is_empty() and not came.has(a):
		var n: int = queue.pop_front()
		for m in links[n]:
			if not came.has(m):
				came[m] = n
				queue.append(m)
	var out := []
	var at := a
	while at >= 0 and came.has(at):
		out.append(nodes[at])
		at = came[at]
	return out

func mat(c: Color, rough := 0.35, metal := 0.35, shine := false) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = rough
	m.metallic = metal
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	if shine:
		m.emission_enabled = true
		m.emission = c
		m.emission_energy_multiplier = 2.0
	return m

func block(parent: Node3D, size: Vector3, at: Vector3, m: Material) -> MeshInstance3D:
	var mesh := BoxMesh.new()
	mesh.size = size
	mesh.material = m
	var n := MeshInstance3D.new()
	n.mesh = mesh
	n.position = at
	parent.add_child(n)
	return n

func spawn(at: Vector2, heading: float) -> Dictionary:
	var model := Node3D.new()
	var black := mat(Color(0.05, 0.05, 0.06), 0.6, 0.1)
	var white := mat(Color(0.93, 0.94, 0.96))
	Body.build(model, white, mat(Color(0.08, 0.12, 0.18), 0.1, 0.7), black, Shapes.CARS[0])
	var tyre := CylinderMesh.new()
	tyre.top_radius = 0.38
	tyre.bottom_radius = 0.38
	tyre.height = 0.3
	tyre.radial_segments = 14
	tyre.material = black
	for x in [1.42, -1.38]:
		block(model, Vector3(0.92, 0.46, 1.36), Vector3(x, 0.56, 0), black)
		for z in [-0.86, 0.86]:
			var w := MeshInstance3D.new()
			w.mesh = tyre
			w.rotation.x = PI / 2
			w.position = Vector3(x, 0.38, z)
			model.add_child(w)
	for z in [-0.96, 0.96]:
		block(model, Vector3(1.15, 0.44, 0.05), Vector3(-0.04, 0.66, z), black)
	block(model, Vector3(0.34, 0.07, 1.2), Vector3(-0.45, 1.46, 0), black)
	var red := block(model, Vector3(0.3, 0.16, 0.5), Vector3(-0.45, 1.55, -0.32), mat(Color(1, 0.05, 0.05), 0.3, 0, true))
	var blue := block(model, Vector3(0.3, 0.16, 0.5), Vector3(-0.45, 1.55, 0.32), mat(Color(0.1, 0.25, 1), 0.3, 0, true))
	add_child(model)
	var c := {"pos": at, "a": heading, "v": 0.0, "model": model, "red": red, "blue": blue, "path": [], "think": 0.0,
		"sees": false, "stuck": 0.0, "back": 0.0}
	cars.append(c)
	place(c)
	return c

func remove_all() -> void:
	for c in cars:
		c.model.queue_free()
	cars.clear()

# точка появления: не вплотную и по возможности не на виду
func hideout(p: Vector2, near: float, far: float) -> Vector2:
	var seen := Vector2.INF
	var order := range(nodes.size())
	for i in range(order.size() - 1, 0, -1):
		var j := rng.randi_range(0, i)
		var t: int = order[i]
		order[i] = order[j]
		order[j] = t
	for i in order:
		var d: float = nodes[i].distance_to(p)
		if d >= near and d <= far:
			if not clear_line(p, nodes[i]):
				return nodes[i]
			seen = nodes[i]
	return seen if seen != Vector2.INF else nodes[order[0]]

func offense(amount: float) -> bool:
	if calm > 0:
		return false
	if stars > 0:
		return false
	heat += amount
	if heat >= 1.0:
		stars = 1
		heat = 0.0
		timer = 0.0
		lost = -12.0     # даём полиции время доехать
		busted = 0.0
		return true
	return false

func finish() -> void:
	stars = 0
	heat = 0.0
	busted = 0.0
	lost = 0.0
	calm = 6.0
	remove_all()

func place(c: Dictionary) -> void:
	var f := Vector2.from_angle(c.a) * 1.4
	var h := Area.height(c.pos)
	c.model.position = Vector3(c.pos.x, h, c.pos.y)
	c.model.rotation = Vector3(0, -c.a, atan((Area.height(c.pos + f) - Area.height(c.pos - f)) / 2.8))

func drive(c: Dictionary, dt: float, target: Vector2, want: float) -> void:
	var diff := angle_difference(c.a, (target - c.pos).angle())
	want *= 1.0 - clampf(absf(diff) / 1.6, 0.0, 0.7)
	if c.back > 0:     # застрял: сдаёт назад
		c.back -= dt
		want = -7.0
		diff = -diff
	c.v = move_toward(c.v, want, (26.0 if absf(want) < absf(c.v) else 13.0) * dt)
	var turn := 3.0 * clampf(absf(c.v) / 5.0, 0.0, 1.0) * clampf(18.0 / maxf(absf(c.v), 1.0), 0.55, 1.0)
	c.a += clampf(diff, -turn * dt, turn * dt)
	c.pos += Vector2.from_angle(c.a) * c.v * dt
	var f := Vector2.from_angle(c.a)
	for off in [1.4, -1.4]:
		for r in walls:
			var q: Vector2 = c.pos + f * off
			var d: Vector2 = q - q.clamp(r.position, r.end)
			var dist := d.length()
			if dist < 1.05 and dist > 0.001:
				c.pos += d / dist * (1.05 - dist)
				c.v *= 0.96
	c.stuck = c.stuck + dt if want > 5.0 and absf(c.v) < 2.0 else 0.0
	if c.stuck > 1.0:
		c.stuck = 0.0
		c.back = 0.9

# удар игрока о полицейскую машину
func bump(c: Dictionary, player) -> float:
	var hit := 0.0
	var f := Vector2.from_angle(player.a)
	var cf := Vector2.from_angle(c.a)
	for po in [1.35, -1.35]:
		for co in [1.35, -1.35]:
			var d: Vector2 = (player.pos + f * po) - (c.pos + cf * co)
			var dist := d.length()
			if dist < 2.0 and dist > 0.001:
				var n := d / dist
				player.pos += n * (2.0 - dist) * 0.5
				c.pos -= n * (2.0 - dist) * 0.5
				var vel: Vector2 = f * player.v + f.orthogonal() * -player.vl
				var into: float = (vel - cf * c.v).dot(n)
				if into < 0:
					hit = maxf(hit, -into)
					vel -= n * into * 0.6
					player.v = vel.dot(f)
					player.vl = -vel.dot(f.orthogonal()) * 0.6
					c.v *= 0.6
	return hit

# events: {"hit": сила удара, "event": "", "star", "escape", "arrest"}
func step(dt: float, player, who: Vector2, speed: float, walking: bool, traffic: Array) -> Dictionary:
	var out := {"hit": 0.0, "event": "", "stars": stars}
	clock += dt
	calm = maxf(0.0, calm - dt)
	heat = maxf(0.0, heat - dt * 0.04)
	if cars.size() < maxi(1, stars):     # без розыска по городу ездит один патруль
		var at := hideout(who, 55.0 if stars > 0 else 110.0, 100.0 if stars > 0 else 300.0)
		spawn(at, (who - at).angle())
	var closest := INF
	var seen := false
	var vel: Vector2 = Vector2.from_angle(player.a) * player.v
	for c in cars:
		var dist: float = c.pos.distance_to(who)
		closest = minf(closest, dist)
		c.think -= dt
		if c.think <= 0:
			c.think = 0.3 + rng.randf() * 0.1
			c.sees = dist < 75.0 and absf(Area.height(c.pos) - Area.height(who)) < 6.0 and clear_line(c.pos, who)
			if stars > 0 and not c.sees:
				c.path = path(c.pos, who)
			elif stars == 0 and c.path.size() < 2:
				c.path = path(c.pos, nodes[rng.randi() % 49])
		var target := who
		var want := 0.0
		if stars > 0:
			var top := 23.0 + 5.0 * stars
			if c.sees:
				target = who + (vel * clampf(dist / 40.0, 0.0, 0.8) if not walking else Vector2.ZERO)
				want = top
				if speed < 4.0:     # игрок стоит: подъехать и не таранить
					want = clampf((dist - 4.2) * 2.0, 0.0, 16.0)
			else:
				while c.path.size() > 1 and (c.pos.distance_to(c.path[0]) < 9.0 or (c.path[0] - c.pos).dot(c.path[1] - c.path[0]) < 0 and clear_line(c.pos, c.path[1])):
					c.path.pop_front()
				if not c.path.is_empty():
					target = c.path[0]
				want = top if c.pos.distance_to(target) > 22.0 else 13.0
		elif c.path.size() > 0:
			if c.pos.distance_to(c.path[0]) < 8.0:
				c.path.pop_front()
			if not c.path.is_empty():
				target = c.path[0]
				want = 10.0
		drive(c, dt, target, want)
		for o in cars:
			if not is_same(o, c):
				var d: Vector2 = c.pos - o.pos
				if d.length() < 3.2 and d.length() > 0.01:
					c.pos += d.normalized() * (3.2 - d.length()) * 0.5
		for t in traffic:
			var d: Vector2 = c.pos - (t.pos + t.off)
			if d.length() < 2.8 and d.length() > 0.01:
				c.pos += d.normalized() * (2.8 - d.length())
		if not walking:
			var hit := bump(c, player)
			out.hit = maxf(out.hit, hit)
			if hit > 4.0 and offense(1.0):
				out.event = "star"
		place(c)
		var blink := fmod(clock * 4.0, 1.0) < 0.5
		c.red.visible = stars == 0 or blink
		c.blue.visible = stars == 0 or not blink
		seen = seen or (c.sees and dist < 65.0) or dist < 22.0
	if stars == 0:
		out.stars = 0
		return out
	timer += dt
	if timer > 25.0 and stars < 3:
		stars += 1
		timer = 0.0
		out.event = "star"
	lost = 0.0 if seen else lost + dt
	var caught := closest < (3.6 if walking else 5.8) and speed < 3.0
	busted = busted + dt / (1.5 if walking else 2.5) if caught else maxf(0.0, busted - dt)
	out.stars = stars
	if busted >= 1.0:
		out.event = "arrest"
		finish()
	elif lost >= ESCAPE:
		out.event = "escape"
		finish()
	return out
