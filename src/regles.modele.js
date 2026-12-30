/* Règles d'affichage d'OrcaSlicer (ConfigManipulation.cpp / Tab.cpp), converties depuis son code :
   line() cache un réglage, field() le grise. */
window.__TRIDENT_RULES__ = (read, bbl) => {
    const hidden = new Set(), off = new Set();
    const line = (k, on) => { on ? hidden.delete(k) : hidden.add(k); };
    const field = (k, on) => { on ? off.delete(k) : off.add(k); };
    const str = (k, whole) => { const v = String(read(k) ?? ''); return whole ? v : v.split(',')[0]; };
    const num = (k) => parseFloat(str(k)) || 0;
    const bool = (k) => /^(1|true)$/.test(str(k));
    const is_tree = (t) => t.startsWith('tree'), is_auto = (t) => t.endsWith('(auto)');
    const is_adaptive_infill_pattern = (p) => ['gyroid', 'tpmsd', 'tpmsfk'].includes(p);
    const is_smoothable_infill_pattern = (p, n) => ['hilbertcurve', 'octagramspiral', 'lightning', 'honeycomb', '3dhoneycomb', 'concentric', 'crosshatch'].includes(p) || (n > 1 && ['grid', 'triangles', 'tri-hexagon', 'cubic'].includes(p));
    const is_separable_infill_pattern = (p) => /*__SEPARABLES__*/.includes(p);
    const gcf_is_marlin_firmware = str("gcode_flavor") === 'marlin2', gcf_is_klipper = str("gcode_flavor") === 'klipper';
    const is_belt_printer = bool("belt_printer"), is_global_config = true;
    const is_belt_tilted = is_belt_printer && /^[xy]$/i.test(str("belt_slice_rotation")) && Math.abs(num("belt_slice_rotation_angle")) > 0;
/*__REGLES_IMPRESSION__*/
    /* Filament */
    { const pa = bool("enable_pressure_advance"), apa = bool("adaptive_pressure_advance");
      field("pressure_advance", pa); field("adaptive_pressure_advance", pa);
      for (const el of ["adaptive_pressure_advance_overhangs", "adaptive_pressure_advance_model", "adaptive_pressure_advance_bridges"]) line(el, pa && apa);
      const pellet = bool("pellet_modded_printer");
      line("pellet_flow_coefficient", pellet); line("filament_diameter", !pellet);
      line("activate_chamber_temp_control", bool("support_chamber_temp_control"));
      for (const el of ["overhang_fan_speed", "overhang_fan_threshold", "internal_bridge_fan_speed"]) field(el, bool("enable_overhang_bridge_fan"));
      field("dont_slow_down_outer_wall", bool("slow_down_for_layer_cooling"));
      line("initial_layer_fan_speed", num("close_fan_the_first_x_layers") <= 0);
      line("additional_cooling_fan_speed", bool("auxiliary_fan"));
      const air = bool("support_air_filtration"), on = bool("activate_air_filtration");
      for (const el of ["activate_air_filtration", "during_print_exhaust_fan_speed", "complete_print_exhaust_fan_speed", "activate_air_filtration_during_print", "activate_air_filtration_on_completion"]) line(el, air);
      field("activate_air_filtration_during_print", on); field("activate_air_filtration_on_completion", on);
      field("during_print_exhaust_fan_speed", on && bool("activate_air_filtration_during_print")); field("complete_print_exhaust_fan_speed", on && bool("activate_air_filtration_on_completion"));
      const ram = bool("filament_multitool_ramming"); field("filament_multitool_ramming_volume", ram); field("filament_multitool_ramming_flow", ram);
      line("long_retractions_when_ec", bbl); line("retraction_distances_when_ec", bbl && bool("long_retractions_when_ec")); }
    /* Imprimante */
    { for (const el of ["scan_first_layer", "bbl_calib_mark_logo", "bbl_use_printhost"]) line(el, bbl);
      line("enable_power_loss_recovery", bbl || gcf_is_marlin_firmware);
      for (const el of ["belt_printer_infinite_y", "belt_slice_rotation_angle", "belt_slice_rotation", "gcode_remap_x", "gcode_remap_y", "gcode_remap_z", "belt_frame_tilt_decouple", "belt_support_floor_offset", "enable_belt_purge_tower"]) line(el, is_belt_printer);
      line("belt_frame_tilt_angle", is_belt_printer && bool("belt_frame_tilt_decouple"));
      line("parallel_printheads_count", bool("support_parallel_printheads"));
      line("fan_direction", bool("auxiliary_fan"));
      line("support_air_filtration", !bool("support_cooling_filter")); line("cooling_filter_enabled", bool("support_cooling_filter"));
      line("wrapping_detection_gcode", false);
      line("wipe_tower_type", !bbl && !is_belt_printer);
      for (const el of ["enable_filament_ramming", "cooling_tube_retraction", "cooling_tube_length", "parking_pos_retraction", "extra_loading_move", "high_current_on_filament_swap"]) field(el, supports_wipe_tower_2);
      field("manual_filament_change", bSEMM); field("purge_in_prime_tower", bSEMM && supports_wipe_tower_2);
      for (const el of ["imex_gantry_count", "imex_tools_per_gantry", "imex_nozzle_clearance_x", "imex_nozzle_clearance_y", "imex_carriage_margin", "imex_tool_layout", "imex_viz_theme", "imex_firmware_managed_zones"]) field(el, bool("is_imex"));
      const many = str("nozzle_diameter", true).split(",").length > 1;
      field("tool_change_on_wipe_tower", !bSEMM && supports_wipe_tower_2 && many); field("wait_for_temp_on_wipe_tower", !bSEMM && supports_wipe_tower_2 && many);
      for (const el of ["extruder_printable_area", "extruder_printable_height", "extruder_bed_exclude_volumes"]) line(el, many);
      const fw = bool("use_firmware_retraction"), ret = num("retraction_length") > 0 || fw, wipe = ret && bool("wipe");
      field("retraction_length", !fw);
      for (const el of ["retraction_minimum_travel", "z_hop", "retract_when_changing_layer"]) field(el, ret);
      for (const el of ["retract_lift_above", "retract_lift_below", "retract_lift_enforce"]) field(el, ret && num("z_hop") > 0);
      for (const el of ["retraction_speed", "deretraction_speed", "retract_restart_extra"]) field(el, ret && !fw);
      field("retract_before_wipe", wipe && num("retract_after_wipe") !== 100); field("retract_after_wipe", wipe && num("retract_before_wipe") !== 100); field("wipe_distance", wipe);
      field("retract_restart_extra_toolchange", num("retract_length_toolchange") > 0);
      field("long_retractions_when_cut", !fw && num("enable_long_retraction_when_cut") > 0); line("retraction_distances_when_cut", !fw && num("enable_long_retraction_when_cut") > 0 && bool("long_retractions_when_cut")); }
    return { hidden, off };
};
