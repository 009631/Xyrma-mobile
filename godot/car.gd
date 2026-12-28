extends Node3D
# Машина игрока: своя модель и физика. Дрифт перенесён из браузерной версии:
# угол заноса следует за рулём и не превышает DRIFT_MAX, поэтому машину не раскручивает.

const DRIFT_MAX := 0.87
const TOP := 52.0        # м/с
const L := 2.7           # колёсная база

var pos := Vector2.ZERO
var a := 0.0             # направление носа
var v := 0.0             # вперёд
var vl := 0.0            # вбок
var steer := 0.0
var drifting := false
var rate := 0.0
var beta := 0.0
var course := 0.0
var wheels: Array[Node3D] = []
var front: Array[Node3D] = []
var body: Node3D
var roll := 0.0
var pitch := 0.0
var smoke: Array[CPUParticles3D] = []
var skid: MultiMesh
var skid_i := 0
var skid_from := [Vector3.ZERO, Vector3.ZERO]

func mat(c: Color, rough := 0.5, metal := 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = rough
	m.metallic = metal
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	return m

# выдавливает боковой профиль (x, y) в объём шириной w; сверху чуть уже
func shell(pts: PackedVector2Array, w: float, top_scale: float, m: Material) -> MeshInstance3D:
	var lo := INF
	var hi := -INF
	for p in pts:
		lo = minf(lo, p.y)
		hi = maxf(hi, p.y)
	var at := func(p: Vector2, s: float) -> Vector3:
		var k := lerpf(1.0, top_scale, (p.y - lo) / (hi - lo))
		return Vector3(p.x, p.y, s * w / 2 * k)
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	st.set_smooth_group(-1)
	for i in pts.size():
		var p := pts[i]
		var q := pts[(i + 1) % pts.size()]
		for vert in [at.call(p, -1.0), at.call(q, -1.0), at.call(q, 1.0), at.call(p, -1.0), at.call(q, 1.0), at.call(p, 1.0)]:
			st.add_vertex(vert)
	var tris := Geometry2D.triangulate_polygon(pts)
	for s in [-1.0, 1.0]:
		for i in tris:
			st.add_vertex(at.call(pts[i], s))
	st.generate_normals()
	var n := MeshInstance3D.new()
	n.mesh = st.commit()
	n.material_override = m
	body.add_child(n)
	return n

func part(size: Vector3, at: Vector3, m: Material) -> void:
	var mesh := BoxMesh.new()
	mesh.size = size
	mesh.material = m
	var n := MeshInstance3D.new()
	n.mesh = mesh
	n.position = at
	body.add_child(n)

func _ready() -> void:
	body = Node3D.new()
	add_child(body)
	var paint := mat(Color(0.8, 0.07, 0.12), 0.25, 0.45)
	var glass := mat(Color(0.08, 0.12, 0.18), 0.1, 0.7)
	var black := mat(Color(0.05, 0.05, 0.06), 0.7)
	shell(PackedVector2Array([Vector2(-2.2, 0.35), Vector2(2.15, 0.35), Vector2(2.28, 0.62), Vector2(1.9, 0.8),
		Vector2(0.75, 0.95), Vector2(-1.55, 0.98), Vector2(-2.22, 0.92)]), 1.86, 0.92, paint)
	shell(PackedVector2Array([Vector2(-1.55, 0.95), Vector2(0.75, 0.93), Vector2(0.05, 1.38), Vector2(-0.95, 1.4)]), 1.68, 0.78, glass)
	part(Vector3(1.05, 0.06, 1.34), Vector3(-0.46, 1.41, 0), paint)
	part(Vector3(0.42, 0.07, 1.78), Vector3(-2.05, 1.16, 0), black)          # спойлер
	for z in [-0.6, 0.6]:
		part(Vector3(0.12, 0.2, 0.08), Vector3(-2.05, 1.03, z), black)
	part(Vector3(4.3, 0.14, 1.9), Vector3(0, 0.36, 0), black)                  # пороги
	var head := mat(Color(1, 0.96, 0.85))
	head.emission_enabled = true
	head.emission = Color(1, 0.95, 0.8)
	var tail := mat(Color(1, 0.05, 0.05))
	tail.emission_enabled = true
	tail.emission = Color(1, 0, 0)
	for z in [-0.62, 0.62]:
		part(Vector3(0.1, 0.12, 0.42), Vector3(2.22, 0.66, z), head)
		part(Vector3(0.08, 0.13, 0.5), Vector3(-2.23, 0.78, z), tail)
	var tyre := CylinderMesh.new()
	tyre.top_radius = 0.37
	tyre.bottom_radius = 0.37
	tyre.height = 0.3
	tyre.material = black
	var rim := CylinderMesh.new()
	rim.top_radius = 0.23
	rim.bottom_radius = 0.23
	rim.height = 0.32
	rim.radial_segments = 10
	rim.material = mat(Color(0.75, 0.76, 0.8), 0.25, 0.9)
	for x in [1.42, -1.38]:
		for z in [-0.88, 0.88]:
			var pivot := Node3D.new()
			pivot.position = Vector3(x, 0.37, z)
			var spin := Node3D.new()
			pivot.add_child(spin)
			for m in [tyre, rim]:
				var n := MeshInstance3D.new()
				n.mesh = m
				n.rotation.x = PI / 2
				spin.add_child(n)
			var spoke := MeshInstance3D.new()
			var sm := BoxMesh.new()
			sm.size = Vector3(0.4, 0.07, 0.33)
			sm.material = black
			spoke.mesh = sm
			spin.add_child(spoke)
			add_child(pivot)
			wheels.append(spin)
			if x > 0:
				front.append(pivot)
			else:
				var p := CPUParticles3D.new()
				p.position = Vector3(x - 0.3, 0.75, z)
				p.amount = 60
				p.lifetime = 1.1
				p.local_coords = false
				p.emitting = false
				p.direction = Vector3.UP
				p.spread = 50
				p.initial_velocity_min = 0.5
				p.initial_velocity_max = 2.0
				p.gravity = Vector3(0, 0.6, 0)
				p.scale_amount_min = 0.6
				p.scale_amount_max = 1.4
				var grow := Curve.new()
				grow.add_point(Vector2(0, 0.35))
				grow.add_point(Vector2(1, 1))
				p.scale_amount_curve = grow
				var fade := Gradient.new()
				fade.set_color(0, Color(0.8, 0.78, 0.8, 0.22))
				fade.set_color(1, Color(0.85, 0.85, 0.87, 0.0))
				p.color_ramp = fade
				var soft := Gradient.new()
				soft.set_color(0, Color(1, 1, 1, 1))
				soft.set_color(1, Color(1, 1, 1, 0))
				var puff := GradientTexture2D.new()
				puff.gradient = soft
				puff.fill = GradientTexture2D.FILL_RADIAL
				puff.fill_from = Vector2(0.5, 0.5)
				puff.fill_to = Vector2(1, 0.5)
				var ball := QuadMesh.new()
				ball.size = Vector2(1.4, 1.4)
				var sk := StandardMaterial3D.new()
				sk.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
				sk.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
				sk.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
				sk.particles_anim_h_frames = 1
				sk.particles_anim_v_frames = 1
				sk.vertex_color_use_as_albedo = true
				sk.albedo_texture = puff
				ball.material = sk
				p.mesh = ball
				add_child(p)
				smoke.append(p)

# следы шин: кольцевой буфер тонких полосок
func skids() -> MultiMeshInstance3D:
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = Color(0, 0, 0, 0.5)
	var q := PlaneMesh.new()
	q.size = Vector2(1, 0.3)
	q.material = m
	skid = MultiMesh.new()
	skid.transform_format = MultiMesh.TRANSFORM_3D
	skid.mesh = q
	skid.instance_count = 900
	for i in 900:
		skid.set_instance_transform(i, Transform3D(Basis().scaled(Vector3.ZERO), Vector3.ZERO))
	var n := MultiMeshInstance3D.new()
	n.multimesh = skid
	n.custom_aabb = AABB(Vector3(-300, -1, -300), Vector3(600, 2, 600))
	return n

func mark() -> void:
	var on := drifting and absf(beta) > 0.22
	for k in 2:
		var p: Vector3 = transform * Vector3(-1.38, 0.0, -0.88 if k == 0 else 0.88)
		p.y = 0.012 + k * 0.001
		var d: Vector3 = p - skid_from[k]
		if on and d.length() > 0.5:
			if d.length() < 3.0:
				var basis := Basis(Vector3.UP, atan2(-d.z, d.x)) * Basis().scaled(Vector3(d.length() + 0.05, 1, 1))
				skid.set_instance_transform(skid_i, Transform3D(basis, skid_from[k] + d / 2))
				skid_i = (skid_i + 1) % 900
			skid_from[k] = p
		elif not on:
			skid_from[k] = p

func drive(dt: float, st_in: float, gas: float, brake: float, hand: bool) -> void:
	steer = move_toward(steer, st_in, dt * (3.2 if st_in != 0 else 6.0))
	var speed := Vector2(v, vl).length()
	beta = -atan2(vl, v) if speed > 0.5 and v > -0.5 else 0.0
	if not drifting and v > 9 and absf(steer) > 0.5 and (hand or (gas > 0.3 and speed > 14 and absf(steer) > 0.85)):
		drifting = true
		rate = 0.0
	if drifting and (speed < 5 or absf(beta) > 1.2 or (absf(steer) < 0.2 and absf(beta) < 0.07)):
		drifting = false
	var acc := 0.0
	if drifting:
		var want := 0.0 if absf(steer) < 0.1 else steer * DRIFT_MAX * (1.0 if gas > 0.3 or hand else 0.45)
		rate += clampf(clampf((want - beta) * 4.5, -2.4, 2.4) - rate, -13 * dt, 13 * dt)
		var b := beta + rate * dt
		var bend := clampf(b / DRIFT_MAX, -1, 1)
		var turn := clampf(10 * bend / maxf(speed, 10), -0.85, 0.85)
		acc = gas * 2.3 - 0.8 - 1.5 * absf(bend) - (0.8 if gas < 0.05 else 0.0) - brake * 9 - (2.5 if hand else 0.0)
		if gas > 0.5 and speed < 11 and not hand and brake < 0.1:
			acc = maxf(acc, 0.8)
		if speed > 23:
			acc = minf(acc, -2)
		var nv := maxf(0, speed + acc * dt)
		course = a - beta + turn * dt
		a = course + b
		pos += Vector2.from_angle(course) * nv * dt
		v = nv * cos(b)
		vl = -nv * sin(b)
		beta = b
	else:
		if gas > 0:
			acc = 11.0 * (1.0 - clampf(v / TOP, 0, 1) * 0.85)
			if v < 0:
				acc = 18.0
		if brake > 0:
			acc = -18.0 if v > 0.5 else -5.0
			if v < -9:
				acc = 0.0
		v += acc * dt
		if gas == 0 and brake == 0:
			v = move_toward(v, 0, (1.5 + absf(v) * 0.03) * dt)
		if hand:
			v = move_toward(v, 0, 9 * dt)
		var lim := 0.62 if absf(v) < 1 else minf(0.62, atan(16.0 * L / (v * v)))
		a += v * tan(steer * lim) / L * dt
		vl *= maxf(0, 1 - 6 * dt)
		var f := Vector2.from_angle(a)
		pos += (f * v + f.orthogonal() * -vl) * dt
		course = a - beta

func collide(boxes: Array[Rect2]) -> float:
	var hit := 0.0
	var f := Vector2.from_angle(a)
	for off in [1.4, -1.4]:
		var c: Vector2 = pos + f * off
		for r in boxes:
			var near := c.clamp(r.position, r.end)
			var d := c - near
			var dist := d.length()
			if dist < 1.05 and dist > 0.001:
				var n := d / dist
				pos += n * (1.05 - dist)
				var vel := f * v + f.orthogonal() * -vl
				var into := vel.dot(n)
				if into < 0:
					hit = maxf(hit, -into)
					vel -= n * into * 1.25
					v = vel.dot(f) * 0.96
					vl = -vel.dot(f.orthogonal()) * 0.6
					if hit > 5:
						drifting = false
				c = pos + f * off
	return hit

func animate(dt: float, gas: float, brake: float) -> void:
	position = Vector3(pos.x, 0, pos.y)
	rotation.y = -a
	for w in wheels:
		w.rotate_z(-v * dt / 0.37)
	var wheel_angle := -beta * 0.7 + steer * 0.15 if drifting else steer * 0.45
	for p in front:
		p.rotation.y = -clampf(wheel_angle, -0.6, 0.6)
	var side := clampf(v * v * steer * 0.00012, -0.07, 0.07) + (beta * 0.05 if drifting else 0.0)
	roll = lerpf(roll, side, minf(1, dt * 6))
	pitch = lerpf(pitch, gas * 0.022 - brake * 0.04, minf(1, dt * 6))
	body.rotation = Vector3(-roll, 0, pitch)
	for s in smoke:
		s.emitting = drifting and absf(beta) > 0.22
