shader_type spatial;
// Асфальт: зерно и трещины на карте нормалей, лужи блестят и отражают небо.
uniform sampler2D grain : repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D grain_n : hint_normal, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D wet : repeat_enable, filter_linear_mipmap;
varying vec3 wp;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	float g = texture(grain, wp.xz / 7.0).r;
	float big = texture(wet, wp.xz / 90.0).r;
	float puddle = smoothstep(0.56, 0.64, big);
	ALBEDO = mix(vec3(0.085, 0.087, 0.098) * (0.65 + g * 0.75), vec3(0.025, 0.03, 0.045), puddle);
	ROUGHNESS = mix(0.82 - g * 0.18, 0.04, puddle);
	METALLIC = puddle * 0.45;
	NORMAL_MAP = texture(grain_n, wp.xz / 7.0).rgb;
	NORMAL_MAP_DEPTH = 1.0 - puddle;
}
