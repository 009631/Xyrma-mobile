extends Node3D
# Кусок города: сетка дорог, кварталы с домами, фонари и площадь для дрифта.

const CELL := 70.0      # шаг квартала
const ROAD := 16.0      # ширина дороги
const N := 6            # кварталов по стороне
var boxes: Array[Rect2] = []   # стены для столкновений
var half := N * CELL / 2.0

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

func many(mesh: Mesh, list: Array[Transform3D]) -> void:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = mesh
	mm.instance_count = list.size()
	for i in list.size():
		mm.set_instance_transform(i, list[i])
	var n := MultiMeshInstance3D.new()
	n.multimesh = mm
	add_child(n)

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

func _ready() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 7
	var asphalt := ShaderMaterial.new()
	asphalt.shader = load("res://road.gdshader")
	asphalt.set_shader_parameter("grain", noise(0.09))
	asphalt.set_shader_parameter("grain_n", noise(0.09, true))
	asphalt.set_shader_parameter("wet", noise(0.012))
	box(Vector3(half * 2 + 200, 1, half * 2 + 200), Vector3(0, -0.5, 0), asphalt)
	var walls: Array[StandardMaterial3D] = []
	for c in [Color("8c6f5a"), Color("4f6275"), Color("7d3c34"), Color("99948a"), Color("333b47")]:
		var m := mat(Color.WHITE, 0.6)
		m.albedo_texture = window_texture(rng, c)
		m.uv1_triplanar = true
		m.uv1_world_triplanar = true
		m.uv1_scale = Vector3.ONE / 12.0
		walls.append(m)
	var walk := mat(Color(0.52, 0.51, 0.5))
	walk.uv1_triplanar = true
	walk.uv1_world_triplanar = true
	walk.uv1_scale = Vector3.ONE / 4.0
	walk.normal_enabled = true
	walk.normal_texture = noise(0.04, true)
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
	for s in [-1, 1]:
		box(Vector3(edge * 2, 1.2, 1), Vector3(0, 0.6, s * edge), fence)
		box(Vector3(1, 1.2, edge * 2), Vector3(s * edge, 0.6, 0), fence)
		boxes.append(Rect2(-edge, s * edge - 0.5, edge * 2, 1))
		boxes.append(Rect2(s * edge - 0.5, -edge, 1, edge * 2))
