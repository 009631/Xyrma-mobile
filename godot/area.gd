extends RefCounted
# Восточный район: набережные, река, два моста и холм с серпантином.

const BRIDGES := [-70.0, 70.0]
const DECK := Vector2(246, 314)      # мост от берега до берега (x)
const RIVER := Vector2(250, 310)
const STEP := 9.0                    # высота одного пролёта серпантина
const FLAT := 105.0                  # дальше этого по z — ровная площадка разворота

# высота дороги в точке; в старом городе всегда ноль
static func height(p: Vector2) -> float:
	if p.x > DECK.x and p.x < DECK.y:
		for z in BRIDGES:
			if absf(p.y - z) < 9.0:
				return 4.5 * sin(PI * (p.x - DECK.x) / (DECK.y - DECK.x))
	if p.x >= 338.0 and p.x <= 458.0 and absf(p.y) <= 140.5:
		var i := clampi(int((p.x - 338.0) / 24.0), 0, 4)
		var s := (FLAT - p.y) if i % 2 == 0 else (p.y + FLAT)
		return STEP * (i + clampf(s / (FLAT * 2), 0, 1))
	return 0.0

static func walls() -> Array[Rect2]:
	var out: Array[Rect2] = []
	# холм: въезд только с запада на юге
	out.append(Rect2(337, -143, 3, 253))
	out.append(Rect2(337, -143, 122, 3))
	out.append(Rect2(360, 140, 99, 3))
	out.append(Rect2(456, -143, 3, 286))
	for i in 4:
		var x := 360.0 + 24.0 * i
		if i % 2 == 0:
			out.append(Rect2(x, -FLAT, 4, FLAT + 143))
		else:
			out.append(Rect2(x, -143, 4, FLAT + 143))
	return out

# парапеты реки и перила мостов
static func rails() -> Array[Rect2]:
	var out: Array[Rect2] = []
	var from := -220.0
	for z in BRIDGES + [228.0]:
		var to: float = minf(z - 8.0, 220.0)
		out.append(Rect2(248, from, 2, to - from))
		out.append(Rect2(310, from, 2, to - from))
		from = z + 8.0
	for z in BRIDGES:
		out.append(Rect2(DECK.x, z - 9, DECK.y - DECK.x, 1))
		out.append(Rect2(DECK.x, z + 8, DECK.y - DECK.x, 1))
	return out

static func surface() -> SurfaceTool:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	st.set_smooth_group(-1)
	return st

static func quad(st: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, d: Vector3) -> void:
	for v in [a, b, c, a, c, d]:
		st.set_uv(Vector2(v.x, v.z) / 7.0)
		st.add_vertex(v)

static func commit(st: SurfaceTool, m: Material, parent: Node3D) -> void:
	st.generate_normals()
	st.generate_tangents()
	var n := MeshInstance3D.new()
	n.mesh = st.commit()
	n.material_override = m
	parent.add_child(n)

static func flat_mat(c: Color, rough := 0.85, metal := 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = rough
	m.metallic = metal
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	return m

# стенка вдоль прямоугольника: верх идёт по высоте соседней дороги
static func wall(st: SurfaceTool, r: Rect2, above: float, caps: Array) -> void:
	var along_x := r.size.x > r.size.y
	var length := maxf(r.size.x, r.size.y)
	var wide := minf(r.size.x, r.size.y)
	var parts := ceili(length / 7.0)
	var side := Vector2(0, 1) if along_x else Vector2(1, 0)
	var dir := Vector2(1, 0) if along_x else Vector2(0, 1)
	var start := r.position + side * wide / 2
	var ends := []
	for k in parts + 1:
		var p := start + dir * (length * k / parts)
		var top := above + maxf(height(p + side * (wide / 2 + 0.5)), height(p - side * (wide / 2 + 0.5)))
		var l := p + side * wide / 2
		var rr := p - side * wide / 2
		ends.append([Vector3(l.x, -0.2, l.y), Vector3(l.x, top, l.y), Vector3(rr.x, top, rr.y), Vector3(rr.x, -0.2, rr.y)])
	for k in parts:
		# бортик поверх стенки: красный и белый через один
		var lift := Vector3(0, 0.22, 0)
		var cap: SurfaceTool = caps[k % 2]
		quad(cap, ends[k][1] + lift, ends[k + 1][1] + lift, ends[k + 1][2] + lift, ends[k][2] + lift)
		for j in [1, 2]:
			quad(cap, ends[k][j], ends[k + 1][j], ends[k + 1][j] + lift, ends[k][j] + lift)
		for j in 3:
			if j == 1:
				continue
			quad(st, ends[k][j], ends[k + 1][j], ends[k + 1][j + 1], ends[k][j + 1])
	for e in [ends[0], ends[parts]]:
		quad(st, e[0], e[1], e[2], e[3])

static func build(city, asphalt: Material) -> void:
	var stone := flat_mat(Color(0.27, 0.25, 0.23))
	var blocks := FastNoiseLite.new()
	blocks.noise_type = FastNoiseLite.TYPE_CELLULAR
	blocks.frequency = 0.06
	blocks.cellular_return_type = FastNoiseLite.RETURN_CELL_VALUE
	var pattern := NoiseTexture2D.new()
	pattern.noise = blocks
	pattern.width = 256
	pattern.height = 256
	pattern.seamless = true
	var tone := Gradient.new()
	tone.set_color(0, Color(0.65, 0.65, 0.65))
	tone.set_color(1, Color(1.25, 1.2, 1.15))
	pattern.color_ramp = tone
	stone.albedo_texture = pattern
	stone.uv1_triplanar = true
	stone.uv1_world_triplanar = true
	stone.uv1_scale = Vector3.ONE / 9.0
	var white := flat_mat(Color(0.8, 0.78, 0.74), 0.7)
	var red := flat_mat(Color(0.72, 0.28, 0.18), 0.6)
	var paint := flat_mat(Color(0.92, 0.82, 0.35), 0.7)

	var water := flat_mat(Color(0.05, 0.22, 0.3), 0.08, 0.55)
	city.box(Vector3(RIVER.y - RIVER.x, 0.06, 440), Vector3((RIVER.x + RIVER.y) / 2, 0.01, 0), water)

	# настил мостов, перила и опоры
	var deck := surface()
	var sides := surface()
	var rail := surface()
	for z in BRIDGES:
		var x := DECK.x
		while x < DECK.y - 0.1:
			var nx := minf(x + 4.0, DECK.y)
			var h := height(Vector2(x, z))
			var nh := height(Vector2(nx - 0.001, z))
			quad(deck, Vector3(x, h + 0.06, z - 9), Vector3(nx, nh + 0.06, z - 9), Vector3(nx, nh + 0.06, z + 9), Vector3(x, h + 0.06, z + 9))
			for s in [-8.6, 8.6]:
				quad(sides, Vector3(x, h - 0.7, z + s), Vector3(nx, nh - 0.7, z + s), Vector3(nx, nh + 0.1, z + s), Vector3(x, h + 0.1, z + s))
				quad(rail, Vector3(x, h + 0.8, z + s), Vector3(nx, nh + 0.8, z + s), Vector3(nx, nh + 1.05, z + s), Vector3(x, h + 1.05, z + s))
				quad(rail, Vector3(x, h, z + s), Vector3(x + 0.3, h, z + s), Vector3(x + 0.3, h + 0.9, z + s), Vector3(x, h + 0.9, z + s))
			x = nx
		for px in [265.0, 295.0]:
			var top := height(Vector2(px, z)) - 0.4
			city.box(Vector3(3, top, 14), Vector3(px, top / 2, z), stone)
			city.box(Vector3(1.2, 9, 1.2), Vector3(px, top + 4.5, z - 9.6), red)
			city.box(Vector3(1.2, 9, 1.2), Vector3(px, top + 4.5, z + 9.6), red)
	commit(deck, asphalt, city)
	commit(sides, stone, city)
	commit(rail, red, city)

	var caps := [surface(), surface()]
	var parapet := surface()
	for r in rails():
		if r.size.y > 1.5:
			wall(parapet, r, 0.9, caps)
	commit(parapet, stone, city)

	# дорога на холме и подпорные стенки
	var road := surface()
	for i in 5:
		var x0 := 338.0 + 24.0 * i
		var x1 := x0 + 24.0
		var mid := x0 + 12.0
		var z := -140.0
		while z < 139.9:
			var nz := minf(z + 7.0, 140.0)
			var h := height(Vector2(mid, z)) + 0.05
			var nh := height(Vector2(mid, nz)) + 0.05
			quad(road, Vector3(x0, h, z), Vector3(x1, h, z), Vector3(x1, nh, nz), Vector3(x0, nh, nz))
			z = nz
	commit(road, asphalt, city)
	var keep := surface()
	for r in walls():
		wall(keep, r, 1.1, caps)
	commit(keep, stone, city)
	commit(caps[0], red, city)
	commit(caps[1], white, city)

	# разметка
	var dash := BoxMesh.new()
	dash.size = Vector3(0.22, 0.02, 3.2)
	dash.material = paint
	var dashes: Array[Transform3D] = []
	for x in [237.0, 326.0]:
		var z := -214.0
		while z < 214.0:
			dashes.append(Transform3D(Basis(), Vector3(x, 0.02, z)))
			z += 7.0
	for i in 5:
		var x := 350.0 + 24.0 * i
		var z := -100.0
		while z < 102.0:
			var slope := (height(Vector2(x, z + 1)) - height(Vector2(x, z - 1))) / 2.0
			dashes.append(Transform3D(Basis(Vector3.RIGHT, -atan(slope)), Vector3(x, height(Vector2(x, z)) + 0.08, z)))
			z += 7.0
	city.many(dash, dashes)

	# фонари вдоль набережных
	var pole := CylinderMesh.new()
	pole.top_radius = 0.09
	pole.bottom_radius = 0.14
	pole.height = 5.0
	pole.radial_segments = 8
	pole.material = flat_mat(Color(0.2, 0.21, 0.23), 0.4, 0.8)
	var lamp := SphereMesh.new()
	lamp.radius = 0.28
	lamp.height = 0.56
	lamp.radial_segments = 8
	lamp.rings = 4
	var glow := flat_mat(Color(1, 0.9, 0.65))
	glow.emission_enabled = true
	glow.emission = Color(1, 0.8, 0.45)
	lamp.material = glow
	var poles: Array[Transform3D] = []
	var lamps: Array[Transform3D] = []
	for x in [246.8, 313.2]:
		var z := -205.0
		while z < 210.0:
			var on_bridge := false
			for b in BRIDGES:
				on_bridge = on_bridge or absf(z - b) < 11.0
			if not on_bridge:
				poles.append(Transform3D(Basis(), Vector3(x, 2.5, z)))
				lamps.append(Transform3D(Basis(), Vector3(x, 5.1, z)))
			z += 24.0
	city.many(pole, poles)
	city.many(lamp, lamps)

	# смотровая площадка на вершине
	var tower := flat_mat(Color(1, 0.35, 0.6))
	tower.emission_enabled = true
	tower.emission = Color(1, 0.2, 0.5)
	city.box(Vector3(1, 14, 1), Vector3(462, 52, -125), tower)
	city.box(Vector3(5, 45, 5), Vector3(462, 22.5, -125), stone)
