extends Node3D
const Body := preload("res://body.gd")
const Shapes := preload("res://shapes.gd")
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
var spinning := false
var grace := 0.0          # после скольжения боком не считать это перекрутом
var spin_out := 0.0       # перекрутил: машину разворачивает
var lock := 0.0           # сколько руль держат до упора
var hold_angle := 0.0
var burn := 0.0           # колёса буксуют на старте
var hand_time := 0.0
var yaw_rate := 0.0
var drifting := false
var rate := 0.0
var path_rate := 0.0
var throttle := 0.0
var beta := 0.0
var course := 0.0
var wheels: Array[Node3D] = []
var front: Array[Node3D] = []
var body: Node3D
var roll := 0.0
var spec: Dictionary = Shapes.CARS[0]
var tune := {"motor": 0, "drift": 0, "neon": 0}

func power() -> float:
	return float(spec.power) * (1.0 + 0.3 * tune.motor)

func top_speed() -> float:
	return float(spec.top) + 8.0 * tune.motor

func max_angle() -> float:
	return minf(float(spec.angle) + 0.12 * tune.drift, 1.22)
var pitch := 0.0
var puffs: MultiMesh
var puff_at: Array[Vector3] = []
var puff_age: PackedFloat32Array
var puff_i := 0
var puff_wait := 0.0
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

func part(size: Vector3, at: Vector3, m: Material) -> void:
	var mesh := BoxMesh.new()
	mesh.size = size
	mesh.material = m
	var n := MeshInstance3D.new()
	n.mesh = mesh
	n.position = at
	body.add_child(n)

func build(index: int, color: Color) -> void:
	spec = Shapes.CARS[index]
	for n in body.get_children():
		body.remove_child(n)
		n.queue_free()
	var paint := mat(color, 0.25, 0.45)
	var glass := mat(Color(0.08, 0.12, 0.18), 0.1, 0.7)
	var black := mat(Color(0.05, 0.05, 0.06), 0.7)
	Body.build(body, paint, glass, black, spec)
	if spec.spoiler:
		part(Vector3(0.36, 0.05, 1.72), Vector3(-2.06, 1.19, 0), black)
		for z in [-0.55, 0.55]:
			part(Vector3(0.1, 0.22, 0.06), Vector3(-2.02, 1.08, z), black)
	for z in [-0.92, 0.92]:
		part(Vector3(0.14, 0.11, 0.24), Vector3(spec.mirror.x, spec.mirror.y, z), paint)        # зеркала
		part(Vector3(1.85, 0.12, 0.1), Vector3(0.02, 0.32, z * 0.95), black)  # пороги
	part(Vector3(0.12, 0.16, 1.3), Vector3(2.29, 0.42, 0), black)             # решётка
	part(Vector3(0.34, 0.14, 1.5), Vector3(-2.16, 0.42, 0), black)            # диффузор
	for x in [1.42, -1.38]:
		part(Vector3(0.92, 0.46, 1.36), Vector3(x, 0.56, 0), black)           # ниши арок
	if tune.neon > 0:
		neon()
	var chrome := mat(Color(0.8, 0.8, 0.85), 0.2, 1.0)
	for z in [-0.45, -0.3]:
		part(Vector3(0.2, 0.09, 0.09), Vector3(-2.3, 0.45, z), chrome)
	var head := mat(Color(1, 0.96, 0.85))
	head.emission_enabled = true
	head.emission = Color(1, 0.95, 0.8)
	var tail := mat(Color(1, 0.05, 0.05))
	tail.emission_enabled = true
	tail.emission = Color(1, 0, 0)
	for z in [-0.62, 0.62]:
		part(Vector3(0.12, 0.07, 0.34), Vector3(2.19, spec.head, z * 0.72), head)
		part(Vector3(0.08, 0.1, 0.42), Vector3(-2.25, spec.tail, z * 0.95), tail)

# свечение под днищем
func neon() -> void:
	var color := Color(0.1, 0.9, 1.0)
	var img := Image.create(64, 32, false, Image.FORMAT_RGBA8)
	for x in 64:
		for y in 32:
			var d := Vector2((x - 31.5) / 31.5, (y - 15.5) / 15.5).length()
			img.set_pixel(x, y, Color(color, clampf(1.0 - d, 0, 1) * 0.9))
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	m.albedo_texture = ImageTexture.create_from_image(img)
	var q := PlaneMesh.new()
	q.size = Vector2(6.2, 3.6)
	q.material = m
	var n := MeshInstance3D.new()
	n.mesh = q
	n.position = Vector3(0, 0.05, 0)
	n.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	body.add_child(n)

func _ready() -> void:
	body = Node3D.new()
	add_child(body)
	build(0, Shapes.COLORS[0])
	var black := mat(Color(0.05, 0.05, 0.06), 0.7)
	var tyre := CylinderMesh.new()
	tyre.top_radius = 0.37
	tyre.bottom_radius = 0.37
	tyre.height = 0.3
	tyre.material = black
	var rim := CylinderMesh.new()
	rim.top_radius = 0.23
	rim.bottom_radius = 0.23
	rim.height = 0.32
	rim.radial_segments = 16
	rim.material = mat(Color(0.75, 0.76, 0.8), 0.25, 0.9)
	for x in [1.42, -1.38]:
		for z in [-0.83, 0.83]:
			var pivot := Node3D.new()
			pivot.position = Vector3(x, 0.37, z)
			var spin := Node3D.new()
			pivot.add_child(spin)
			for m in [tyre, rim]:
				var n := MeshInstance3D.new()
				n.mesh = m
				n.rotation.x = PI / 2
				spin.add_child(n)
			for i in 5:
				var spoke := MeshInstance3D.new()
				var sm := BoxMesh.new()
				sm.size = Vector3(0.21, 0.055, 0.34)
				sm.material = black
				spoke.mesh = sm
				spoke.rotation.z = TAU * i / 5
				spoke.position = Vector3(cos(spoke.rotation.z), sin(spoke.rotation.z), 0) * 0.11
				spin.add_child(spoke)
			add_child(pivot)
			wheels.append(spin)
			if x > 0:
				front.append(pivot)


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

# дым: свой пул из полупрозрачных клубов, невидимых до первого дрифта
func smoke_node() -> MultiMeshInstance3D:
	var img := Image.create(64, 64, false, Image.FORMAT_RGBA8)
	for px in 64:
		for py in 64:
			var d := Vector2(px - 31.5, py - 31.5).length() / 31.5
			img.set_pixel(px, py, Color(1, 1, 1, clampf(1.0 - d, 0, 1)))
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	m.billboard_keep_scale = true
	m.vertex_color_use_as_albedo = true
	m.albedo_texture = ImageTexture.create_from_image(img)
	var q := QuadMesh.new()
	q.size = Vector2(1.4, 1.4)
	q.material = m
	puffs = MultiMesh.new()
	puffs.transform_format = MultiMesh.TRANSFORM_3D
	puffs.use_colors = true
	puffs.mesh = q
	puffs.instance_count = 64
	puff_age.resize(64)
	for i in 64:
		puff_at.append(Vector3.ZERO)
		puff_age[i] = 9.0
		puffs.set_instance_transform(i, Transform3D(Basis().scaled(Vector3.ONE * 0.001), Vector3.ZERO))
		puffs.set_instance_color(i, Color(1, 1, 1, 0))
	var n := MultiMeshInstance3D.new()
	n.multimesh = puffs
	n.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	n.custom_aabb = AABB(Vector3(-300, -5, -300), Vector3(600, 20, 600))
	return n

func smoke_step(dt: float) -> void:
	puff_wait -= dt
	if (burn > 0 or (drifting and absf(beta) > 0.22)) and puff_wait <= 0:
		puff_wait = 0.075
		for z in [-0.83, 0.83]:
			puff_at[puff_i] = transform * Vector3(-1.7, 0.6, z) + Vector3(randf() - 0.5, 0, randf() - 0.5) * 0.4
			puff_age[puff_i] = 0.0
			puff_i = (puff_i + 1) % 64
	for i in 64:
		if puff_age[i] > 0.8:
			continue
		puff_age[i] += dt
		var t := clampf(puff_age[i] / 0.75, 0, 1)
		if puff_age[i] > 0.8:
			puffs.set_instance_transform(i, Transform3D(Basis().scaled(Vector3.ONE * 0.001), Vector3.ZERO))
			continue
		puff_at[i].y += dt * 0.9
		puffs.set_instance_transform(i, Transform3D(Basis().scaled(Vector3.ONE * lerpf(0.4, 1.15, t)), puff_at[i]))
		puffs.set_instance_color(i, Color(0.82, 0.8, 0.82, 0.24 * (1.0 - t)))

func mark() -> void:
	var on := burn > 0 or (drifting and absf(beta) > 0.22)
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

# разворот: нос вращается свободно, а машину несёт туда, куда ехала
func spin(dt: float, st_in: float, gas: float) -> void:
	var f := Vector2.from_angle(a)
	var world := f * v + f.orthogonal() * -vl
	if spin_out <= 0 and (world.length() > 6.0 or gas <= 0.4):
		# ручник держат: машина встаёт боком и так скользит
		var side := signf(st_in) if absf(st_in) > 0.3 else signf(angle_difference(world.angle(), a))
		var next := rotate_toward(a, world.angle() + side * PI / 2, 3.6 * dt) if world.length() > 0.5 else a
		yaw_rate = angle_difference(a, next) / dt
		a = next
	else:
		yaw_rate = move_toward(yaw_rate, signf(st_in) * (3.6 + 0.6 * gas), dt * 12.0)
		a += yaw_rate * dt
	world = world.move_toward(Vector2.ZERO, (9.0 - 5.0 * gas) * dt)
	f = Vector2.from_angle(a)
	if gas > 0.4 and world.length() < 6.0:     # медленно и с газом: «пятаки»
		world = world.lerp(f * 5.0 * gas, minf(1.0, dt * 2.5))
	pos += world * dt
	v = world.dot(f)
	vl = -world.dot(f.orthogonal())
	var moving := world.length() > 0.5
	beta = -atan2(vl, v) if moving else 0.0
	course = world.angle() if moving else a
	drifting = moving

func drive(dt: float, st_in: float, gas: float, brake: float, hand: bool) -> void:
	steer = move_toward(steer, st_in, dt * (10.0 if st_in * steer < 0 else (4.5 if st_in != 0 else 7.0)))
	var speed := Vector2(v, vl).length()
	beta = -atan2(vl, v) if speed > 0.5 and v > -0.5 else 0.0
	# ручник с рулём до упора: короткое касание даёт занос, удержание крутит машину
	hand_time = hand_time + dt if hand and absf(st_in) > 0.8 else 0.0
	if not spinning and hand_time > 0.3 and (speed > 6 or gas > 0.4):
		spinning = true
		yaw_rate = signf(st_in) * 2.0
	# старт с полным газом: колёса срываются в букс
	if speed < 2.0 and gas > 0.85 and brake < 0.1 and not hand and not spinning:
		burn = 1.4
	burn = maxf(0.0, burn - dt) if gas > 0.6 else 0.0
	if burn > 0 and not drifting and not spinning and speed > 3.0 and absf(steer) > 0.25:
		drifting = true
		throttle = gas
		rate = steer * 1.4
		hold_angle = steer * max_angle() * 0.6
		path_rate = 0.0
	if spin_out > 0:
		spin_out -= dt
		spin(dt, signf(yaw_rate), gas * 0.5)
		if spin_out <= 0:
			spinning = false
			drifting = false
		return
	if spinning:
		if hand and speed > 1.0:
			spin(dt, st_in, gas)
			return
		spinning = false
		drifting = v > -1.0 and speed > 5 and absf(beta) < 1.8     # занос продолжается
		grace = 1.0
		hold_angle = clampf(beta, -max_angle(), max_angle())
		rate = yaw_rate * 0.4
		path_rate = 0.0
	if not drifting and v > 9 and absf(steer) > 0.5 and (hand or (gas > 0.3 and speed > 14 and absf(steer) > 0.85)):
		drifting = true
		rate = steer * 1.2      # толчок при входе
		hold_angle = steer * max_angle() * 0.6
		lock = 0.0
		path_rate = 0.0
	if drifting and burn == 0 and (speed < 4 or (absf(steer) < 0.2 and absf(beta) < 0.1 and absf(rate) < 0.5)):
		drifting = false
	grace = maxf(0.0, grace - dt)
	if grace == 0 and drifting and absf(beta) > 1.25 + 0.08 * tune.drift and speed > 5:
		drifting = false
		spinning = true
		spin_out = 0.7
		lock = 0.0
		yaw_rate = signf(beta) * 3.0
		spin(dt, signf(beta), gas * 0.5)
		return
	var acc := 0.0
	if drifting:
		# угол держится газом: отпустил - нос плавно возвращается
		throttle = move_toward(throttle, gas, dt * 3.0)
		# руль задаёт угол, пружина даёт машине вес. Отпустил руль на газу — угол остаётся.
		# руль до упора дольше секунды на полном газу — перекрутил, развернёт
		var want := steer * max_angle() * lerpf(0.55, 1.0, throttle) * (1.1 if hand else 1.0)
		if absf(st_in) < 0.15:
			want = hold_angle if throttle > 0.3 else 0.0
		else:
			hold_angle = clampf(beta, -max_angle(), max_angle())
		lock = lock + dt if absf(st_in) > 0.92 and throttle > 0.7 and st_in * beta > 0 else maxf(0.0, lock - dt * 4.0)
		var over: float = lock - 1.1 - 0.2 * tune.drift
		if over > 0:
			want = signf(st_in) * (max_angle() + over * 2.5)
		rate += ((want - beta) * 19.0 - rate * 7.0) * dt
		rate = clampf(rate, -3.4, 3.4)
		var b := beta + rate * dt
		var bend := clampf(b / max_angle(), -1, 1)
		var turn := bend * clampf(26.0 / maxf(speed, 10), 0.85, 1.6) * (1.0 + 0.5 * brake + (0.3 if hand else 0.0))
		path_rate = lerpf(path_rate, turn, minf(1.0, dt * 7.0))     # инерция: машину сначала несёт по старому пути
		turn = path_rate
		acc = gas * (2.3 + 1.1 * tune.motor) - 0.8 - 1.5 * absf(bend) - (0.8 if gas < 0.05 else 0.0) - brake * 9 - (2.5 if hand else 0.0)
		if gas > 0.5 and speed < 11 and not hand and brake < 0.1:
			acc = maxf(acc, 4.0 if burn > 0 else 0.8)
		if speed > 23 + 2.5 * tune.motor:     # мотор поднимает скорость в заносе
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
			acc = 11.0 * power() * (1.0 - clampf(v / top_speed(), 0, 1) * 0.85)
			# неполный газ: тяга слабее и скорость держится ниже
			if gas < 0.99:
				acc *= gas
				if v > top_speed() * lerpf(0.15, 1.0, gas):
					acc = -(1.5 + v * 0.03)
			if v < 0:
				acc = 18.0
			if burn > 0:     # буксуют — разгон хуже
				acc *= 0.55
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
						spinning = false
				c = pos + f * off
	return hit

func animate(dt: float, gas: float, brake: float) -> void:
	position = Vector3(pos.x, 0, pos.y)
	rotation.y = -a
	var roll_speed := v
	if (spinning or drifting or burn > 0) and gas > 0.1:     # в заносе колёса буксуют от газа
		roll_speed = maxf(v, 8.0 + 16.0 * gas)
	for w in wheels:
		w.rotate_z(-roll_speed * dt / 0.37)
	var wheel_angle := -beta * 0.7 + steer * 0.15 if drifting else steer * 0.45
	for p in front:
		p.rotation.y = -clampf(wheel_angle, -0.6, 0.6)
	var side := clampf(v * v * steer * 0.00012, -0.07, 0.07) + (beta * 0.05 if drifting else 0.0)
	roll = lerpf(roll, side, minf(1, dt * 6))
	pitch = lerpf(pitch, gas * 0.022 - brake * 0.04, minf(1, dt * 6))
	body.rotation = Vector3(-roll, 0, pitch)
