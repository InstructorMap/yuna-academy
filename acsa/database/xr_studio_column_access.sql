-- Preserve existing RLS and never grant writes to assessment or identity columns.
grant insert (patient_history,xr_model,priority_action,weights,previous_id),
 update (patient_history,xr_model,priority_action,weights,previous_id)
 on public.acsa_xr_scenarios to authenticated;
grant insert (scene_checked,exchanges) on public.acsa_xr_results to authenticated;
