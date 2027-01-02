extends RefCounted
# Кузов машины: поверхность натянута по сечениям, с колёсными арками и сужающимся верхом.

const AXLES := [1.42, -1.38]
const ARCH := 0.47

static func at(table: Array, x: float) -> Array:
	if x <= table[0][0]:
		return table[0]
	for i in table.size() - 1:
		if x <= table[i + 1][0]:
			var t: float = (x - table[i][0]) / (table[i + 1][0] - table[i][0])
			var out := []
			for k in table[i].size():
				out.append(lerpf(table[i][k], table[i + 1][k], t))
			return out
	return table[table.size() - 1]

static func quad(st: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, d: Vector3) -> void:
	for v in [a, b, c, a, c, d]:
		st.add_vertex(v)

static func loft(rings: Array, st: SurfaceTool, from: int, to: int) -> void:
	for i in rings.size() - 1:
		for j in range(from, to):
			quad(st, rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1])

static func commit(st: SurfaceTool, m: Material, parent: Node3D) -> void:
	st.generate_normals()
	var n := MeshInstance3D.new()
	n.mesh = st.commit()
	n.material_override = m
	parent.add_child(n)

static func begin() -> SurfaceTool:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	st.set_smooth_group(0)
	return st

static func build(parent: Node3D, paint: Material, glass: Material, black: Material, shape: Dictionary) -> void:
	var hull: Array = shape.hull
	var cabin: Array = shape.cabin
	var xs: Array[float] = []
	var x := -2.25
	while x < 2.3:
		xs.append(x)
		x += 0.09
	xs.append(2.3)
	var rings := []
	for px in xs:
		var s := at(hull, px)
		var w: float = s[1]
		var low: float = s[2]
		for ax in AXLES:
			var d: float = absf(px - ax)
			w += 0.065 * smoothstep(0.75, 0.15, d)     # раздутые крылья
			if d < ARCH:
				low = maxf(low, 0.37 + sqrt(ARCH * ARCH - d * d))
		low = minf(low, s[3] - 0.05)
		var half := [Vector3(px, low, w * 0.93), Vector3(px, lerpf(low, s[3], 0.45), w),
			Vector3(px, s[3] - 0.05, w * 0.98), Vector3(px, s[3] + 0.015, w * 0.86), Vector3(px, s[4], w * 0.45), Vector3(px, s[4] + 0.01, 0)]
		var ring := half.duplicate()
		for i in range(half.size() - 2, -1, -1):
			ring.append(Vector3(half[i].x, half[i].y, -half[i].z))
		rings.append(ring)
	var st := begin()
	loft(rings, st, 0, rings[0].size() - 1)
	for end in [0, rings.size() - 1]:
		var r: Array = rings[end]
		for j in range(0, 5):
			quad(st, r[j], r[j + 1], r[r.size() - 2 - j], r[r.size() - 1 - j])
	commit(st, paint, parent)
	# днище и тёмные ниши арок
	var under := begin()
	for i in rings.size() - 1:
		quad(under, rings[i][0], rings[i + 1][0], rings[i + 1][rings[i].size() - 1], rings[i][rings[i].size() - 1])
	commit(under, black, parent)
	# салон: стёкла и крыша
	var cab := []
	var cx: float = cabin[0][0]
	while cx < cabin[cabin.size() - 1][0] + 0.01:
		var c := at(cabin, cx)
		cab.append([Vector3(cx, c[3], c[1]), Vector3(cx, lerpf(c[3], c[4], 0.93), c[2] + 0.02), Vector3(cx, c[4], c[2] * 0.8),
			Vector3(cx, c[4] + 0.025, 0), Vector3(cx, c[4], -c[2] * 0.8), Vector3(cx, lerpf(c[3], c[4], 0.93), -c[2] - 0.02), Vector3(cx, c[3], -c[1])])
		cx += 0.125
	var win := begin()
	var roof := begin()
	for i in cab.size() - 1:
		var mx: float = cab[i][0].x
		for j in 6:
			var painted: bool = (j >= 1 and j <= 4 and mx > shape.roof[0] and mx < shape.roof[1])
			quad(roof if painted else win, cab[i][j], cab[i + 1][j], cab[i + 1][j + 1], cab[i][j + 1])
	commit(win, glass, parent)
	commit(roof, paint, parent)

# полоса или накладка, повторяющая верх кузова между x0 и x1 на расстоянии z0..z1 от середины
static func stripe(parent: Node3D, m: Material, shape: Dictionary, x0: float, x1: float, z0: float, z1: float) -> void:
	var st := begin()
	var x := x0
	while x < x1 - 0.001:
		var nx := minf(x + 0.09, x1)
		var p := []
		for px in [x, nx]:
			var s := at(shape.hull, px)
			for z in [z0, z1]:
				var edge: float = s[1] * 0.45
				var y: float = lerpf(s[4] + 0.01, s[4], clampf(absf(z) / edge, 0, 1))
				p.append(Vector3(px, y + 0.012, z))
		quad(st, p[0], p[2], p[3], p[1])
		x = nx
	commit(st, m, parent)
