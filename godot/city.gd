extends Node3D
const Area := preload("res://area.gd")
# Кусок города: сетка дорог, кварталы с домами, фонари и площадь для дрифта.

const CELL := 70.0      # шаг квартала
const ROAD := 16.0      # ширина дороги
const N := 6            # кварталов по стороне
var boxes: Array[Rect2] = []   # стены для столкновений
var tall: Array[Rect2] = []    # из них дома: в них не заходит камера
var half := N * CELL / 2.0
var trees: Array[Dictionary] = []
var trunk_mesh: MultiMesh
var crown_mesh: MultiMesh

# дерево не останавливает машину, а падает; через 20 секунд встаёт снова
func knock(dt: float, pos: Vector2, heading: float, speed: float) -> bool:
	var hit := false
	var f := Vector2.from_angle(heading)
	for i in trees.size():
		var t: Dictionary = trees[i]
		if t.down > 0:
			t.down -= dt
			t.fall = minf(1.0, t.fall + dt * 3.0)
			if t.down <= 0:
				t.fall = 0.0
			lean(i)
		elif speed > 1.0 and t.at.distance_squared_to(pos) < 9.0:
			var near: Vector2 = pos + f * clampf((t.at - pos).dot(f), -1.8, 1.8)
			if t.at.distance_to(near) < 1.15:
				t.down = 20.0
				t.dir = (t.at - pos).normalized()
				hit = true
	return hit

func lean(i: int) -> void:
	var t: Dictionary = trees[i]
	var foot := Vector3(t.at.x, 0.1, t.at.y)
	var axis := Vector3(t.dir.y, 0, -t.dir.x)
	var turn := Basis(axis, t.fall * t.fall * 1.5) if axis.length() > 0.5 else Basis()
	for pair in [[trunk_mesh, t.trunk], [crown_mesh, t.crown]]:
		var tr: Transform3D = pair[1]
		pair[0].set_instance_transform(i, Transform3D(turn * tr.basis, foot + turn * (tr.origin - foot)))

func mat(c: Color, rough := 0.85, metal := 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = rough
	m.metallic = metal
	return m

func box(size: Vector3, pos: Vector3, m: Material) -> MeshInstance3D:
	var mesh := BoxMesh.new()
	mesh.size = size
	mesh.material = m
	var n := MeshInstance3D.new()
	n.mesh = mesh
	n.position = pos
	add_child(n)
	return n

func many(mesh: Mesh, list: Array[Transform3D]) -> MultiMesh:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = mesh
	mm.instance_count = list.size()
	for i in list.size():
		mm.set_instance_transform(i, list[i])
	var n := MultiMeshInstance3D.new()
	n.multimesh = mm
	add_child(n)
	return mm

func window_texture(rng: RandomNumberGenerator, wall: Color) -> ImageTexture:
	var img := Image.create(128, 128, false, Image.FORMAT_RGB8)
	img.fill(wall)
	for x in 4:
		for y in 4:
			var lit := rng.randf() < 0.18
			var glass := Color(1.0, 0.82, 0.5) if lit else Color(0.16, 0.24, 0.34).lightened(rng.randf() * 0.15)
			img.fill_rect(Rect2i(x * 32 + 6, y * 32 + 7, 20, 19), glass)
	img.generate_mipmaps()
	return ImageTexture.create_from_image(img)

func noise(freq: float, normal := false) -> NoiseTexture2D:
	var n := FastNoiseLite.new()
	n.frequency = freq
	n.fractal_octaves = 4
	var t := NoiseTexture2D.new()
	t.noise = n
	t.seamless = true
	t.as_normal_map = normal
	t.bump_strength = 6.0
	return t

# мягкая тень у подножия дома (вместо SSAO, который телефону дорог)
func contact_shade(pos: Vector3, w: float, d: float) -> void:
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	var g := Gradient.new()
	g.set_color(0, Color(0, 0, 0, 0.6))
	g.set_color(1, Color(0, 0, 0, 0))
	g.add_point(0.62, Color(0, 0, 0, 0.45))
	var t := GradientTexture2D.new()
	t.gradient = g
	t.fill = GradientTexture2D.FILL_SQUARE
	t.fill_from = Vector2(0.5, 0.5)
	t.fill_to = Vector2(1, 0.5)
	m.albedo_texture = t
	var q := PlaneMesh.new()
	q.size = Vector2(w + 3.5, d + 3.5)
	q.material = m
	var n := MeshInstance3D.new()
	n.mesh = q
	n.position = pos
	add_child(n)

func glowing(c: Color, energy: float) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.emission_enabled = true
	m.emission = c
	m.emission_energy_multiplier = energy
	return m

func decorate(rng: RandomNumberGenerator) -> void:
	var shop := glowing(Color(0.62, 0.5, 0.34), 0.25)
	var dark := mat(Color(0.09, 0.09, 0.11), 0.5, 0.4)
	var neons := []
	for c in [Color(1, 0.15, 0.6), Color(0.1, 0.85, 1), Color(0.55, 0.3, 1), Color(1, 0.55, 0.05), Color(0.2, 1, 0.45)]:
		neons.append(glowing(c, 2.2))
	var batch := {}
	var put := func(size: Vector3, at: Vector3, m: Material) -> void:
		if not batch.has(m):
			var list: Array[Transform3D] = []
			batch[m] = list
		batch[m].append(Transform3D(Basis().scaled(size), at))
	for r in boxes.duplicate():
		if r.size.x < 3 or r.size.y < 3 or r.size.x > 30:
			continue
		var c: Vector2 = r.get_center()
		var w: float = r.size.x
		var d: float = r.size.y
		put.call(Vector3(w + 0.12, 2.6, d + 0.12), Vector3(c.x, 1.45, c.y), dark)           # первый этаж
		for s in [-1.0, 1.0]:
			for k in 4:
				var off := (k - 1.5) * 0.23
				put.call(Vector3(w * 0.16, 1.55, 0.06), Vector3(c.x + w * off, 1.3, c.y + s * (d / 2 + 0.08)), shop)
				put.call(Vector3(0.06, 1.55, d * 0.16), Vector3(c.x + s * (w / 2 + 0.08), 1.3, c.y + d * off), shop)
		var neon: Material = neons[rng.randi() % neons.size()]
		var side := -1.0 if rng.randf() < 0.5 else 1.0
		if rng.randf() < 0.5:
			put.call(Vector3(w * 0.6, 0.55, 0.14), Vector3(c.x, 3.2, c.y + side * (d / 2 + 0.14)), neon)
		else:
			put.call(Vector3(0.14, 0.55, d * 0.6), Vector3(c.x + side * (w / 2 + 0.14), 3.2, c.y), neon)
	for m in batch:
		var unit := BoxMesh.new()
		unit.material = m
		many(unit, batch[m])
	# деревья вдоль тротуаров
	var trunk := CylinderMesh.new()
	trunk.top_radius = 0.1
	trunk.bottom_radius = 0.18
	trunk.height = 2.6
	trunk.radial_segments = 6
	trunk.material = mat(Color(0.25, 0.17, 0.11))
	var crown := SphereMesh.new()
	crown.radius = 1.25
	crown.height = 2.3
	crown.radial_segments = 8
	crown.rings = 5
	crown.material = glowing(Color(0.24, 0.5, 0.2), 0.12)
	var trunks: Array[Transform3D] = []
	var crowns: Array[Transform3D] = []
	var side_w := CELL - ROAD
	for i in N:
		for j in N:
			if (i == 2 or i == 3) and (j == 2 or j == 3):
				continue
			var cx := -half + CELL * (i + 0.5)
			var cz := -half + CELL * (j + 0.5)
			var e := side_w / 2 - 0.35
			for t in [-14.0, 0.0, 14.0]:
				for p in [Vector2(t, -e), Vector2(t, e), Vector2(-e, t), Vector2(e, t)]:
					if rng.randf() < 0.55:
						trunks.append(Transform3D(Basis(), Vector3(cx + p.x, 1.4, cz + p.y)))
						crowns.append(Transform3D(Basis().scaled(Vector3.ONE * rng.randf_range(0.8, 1.15)), Vector3(cx + p.x, 3.2, cz + p.y)))
	trunk_mesh = many(trunk, trunks)
	crown_mesh = many(crown, crowns)
	for i in trunks.size():
		trees.append({"at": Vector2(trunks[i].origin.x, trunks[i].origin.z), "trunk": trunks[i], "crown": crowns[i],
			"fall": 0.0, "down": 0.0, "dir": Vector2.ZERO})
	# пешеходные переходы у перекрёстков
	var stripe := BoxMesh.new()
	stripe.size = Vector3(2.6, 0.02, 0.6)
	stripe.material = mat(Color(0.75, 0.75, 0.72), 0.6)
	var stripes: Array[Transform3D] = []
	for i in N + 1:
		for j in N + 1:
			if i == 3 and j == 3:
				continue
			var p := Vector2(-half + CELL * i, -half + CELL * j)
			for s in [-1.0, 1.0]:
				var off := -ROAD / 2 + 1.0
				while off < ROAD / 2 - 0.5:
					stripes.append(Transform3D(Basis(), Vector3(p.x + s * (ROAD / 2 + 1.8), 0.013, p.y + off)))
					stripes.append(Transform3D(Basis(Vector3.UP, PI / 2), Vector3(p.x + off, 0.013, p.y + s * (ROAD / 2 + 1.8))))
					off += 1.5
	many(stripe, stripes)

func _ready() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 7
	var asphalt := ShaderMaterial.new()
	asphalt.shader = load("res://road.gdshader")
	asphalt.set_shader_parameter("grain", noise(0.09))
	asphalt.set_shader_parameter("grain_n", noise(0.09, true))
	asphalt.set_shader_parameter("wet", noise(0.012))
	box(Vector3(920, 1, 720), Vector3(120, -0.5, 0), asphalt)
	var walls: Array[StandardMaterial3D] = []
	for c in [Color("8c6f5a"), Color("4f6275"), Color("7d3c34"), Color("99948a"), Color("333b47")]:
		var m := mat(Color.WHITE, 0.6)
		m.albedo_texture = window_texture(rng, c)
		m.uv1_triplanar = true
		m.uv1_world_triplanar = true
		m.uv1_scale = Vector3.ONE / 12.0
		walls.append(m)
	var walk := mat(Color(0.33, 0.3, 0.27))
	walk.uv1_triplanar = true
	walk.uv1_world_triplanar = true
	walk.uv1_scale = Vector3.ONE / 4.0
	var grass := mat(Color(0.25, 0.42, 0.2))
	var side := CELL - ROAD
	for i in N:
		for j in N:
			var cx := -half + CELL * (i + 0.5)
			var cz := -half + CELL * (j + 0.5)
			if (i == 2 or i == 3) and (j == 2 or j == 3):
				continue   # площадь в центре
			box(Vector3(side, 0.16, side), Vector3(cx, 0.08, cz), walk)
			if rng.randf() < 0.12:
				box(Vector3(side - 8, 0.04, side - 8), Vector3(cx, 0.18, cz), grass)
				continue
			for qx in [-1, 1]:
				for qz in [-1, 1]:
					var w := rng.randf_range(16, 21)
					var d := rng.randf_range(16, 21)
					var h := rng.randf_range(9, 42)
					var px: float = cx + qx * 12.0
					var pz: float = cz + qz * 12.0
					box(Vector3(w, h, d), Vector3(px, h / 2, pz), walls[rng.randi() % walls.size()])
					box(Vector3(w + 0.6, 0.6, d + 0.6), Vector3(px, h + 0.3, pz), walk)
					contact_shade(Vector3(px, 0.175, pz), w, d)
					boxes.append(Rect2(px - w / 2, pz - d / 2, w, d))
	# разметка
	var dash := BoxMesh.new()
	dash.size = Vector3(3.2, 0.02, 0.22)
	dash.material = mat(Color(0.92, 0.82, 0.35), 0.7)
	var dashes: Array[Transform3D] = []
	for i in N + 1:
		var line := -half + CELL * i
		var t := -half
		while t < half:
			if absf(fposmod(t + half, CELL)) > ROAD / 2 and fposmod(t + half, CELL) < CELL - ROAD / 2:
				if not (i == 3 and absf(t) < CELL):
					dashes.append(Transform3D(Basis(), Vector3(t, 0.011, line)))
					dashes.append(Transform3D(Basis(Vector3.UP, PI / 2), Vector3(line, 0.011, t)))
			t += 7.0
	many(dash, dashes)
	# фонари
	var pole := CylinderMesh.new()
	pole.top_radius = 0.09
	pole.bottom_radius = 0.14
	pole.height = 6.0
	pole.material = mat(Color(0.2, 0.21, 0.23), 0.4, 0.8)
	var lamp := BoxMesh.new()
	lamp.size = Vector3(0.9, 0.18, 0.4)
	var glow := mat(Color(1, 0.9, 0.65))
	glow.emission_enabled = true
	glow.emission = Color(1, 0.8, 0.45)
	lamp.material = glow
	var poles: Array[Transform3D] = []
	var lamps: Array[Transform3D] = []
	for i in N:
		for j in N + 1:
			if (i == 2 or i == 3) and j == 3:
				continue
			var x := -half + CELL * (i + 0.5)
			var z := -half + CELL * j + ROAD / 2 + 0.8
			if j == N:
				z -= ROAD + 1.6
			poles.append(Transform3D(Basis(), Vector3(x, 3, z)))
			lamps.append(Transform3D(Basis(Vector3.UP, PI / 2), Vector3(x, 6, z)))
	many(pole, poles)
	many(lamp, lamps)
	# забор по краю
	var edge := half + ROAD / 2 + 2
	var fence := mat(Color(0.7, 0.3, 0.2))
	var east := 460.0
	for s in [-1, 1]:
		box(Vector3(edge + east, 1.2, 1), Vector3((east - edge) / 2, 0.6, s * edge), fence)
	for x in [-edge, east]:
		box(Vector3(1, 1.2, edge * 2), Vector3(x, 0.6, 0), fence)
	decorate(rng)
	# дома за холмом: добавляются после украшений старого города
	for at in [Vector2(358, -185), Vector2(420, -185), Vector2(358, 185), Vector2(420, 185)]:
		var h := rng.randf_range(16, 34)
		box(Vector3(34, h, 30), Vector3(at.x, h / 2, at.y), walls[rng.randi() % walls.size()])
		box(Vector3(34.6, 0.6, 30.6), Vector3(at.x, h + 0.3, at.y), walk)
		boxes.append(Rect2(at.x - 17, at.y - 15, 34, 30))
	tall = boxes.duplicate()
	for s in [-1, 1]:
		boxes.append(Rect2(-edge, s * edge - 0.5, edge + east, 1))
	for x in [-edge, east]:
		boxes.append(Rect2(x - 0.5, -edge, 1, edge * 2))
	Area.build(self, asphalt)
	boxes.append_array(Area.walls())
	boxes.append_array(Area.rails())
