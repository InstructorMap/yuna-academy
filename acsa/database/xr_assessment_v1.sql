-- Formative assessment. Client events are observations, not verified competence.
alter table public.acsa_xr_scenarios
 add column xr_model text not null default 'custom' check(xr_model in ('custom','bike','road','loss','air','chest','neuro','child','aed')),
 add column previous_id uuid references public.acsa_xr_scenarios(id) check(previous_id<>id),
 add column priority_action text,
 add column weights integer[] not null default '{15,20,20,20,10,10,5}'
 check(array_ndims(weights)=1 and array_lower(weights,1)=1 and cardinality(weights)=7 and array_position(weights,null) is null and 0<=all(weights) and weights[1]+weights[2]+weights[3]+weights[4]+weights[5]+weights[6]+weights[7]=100),
 add constraint xr_priority_valid check(priority_action is null or (priority_action=any(expected_actions) and array_position(expected_actions,null) is null and priority_action not in ('evaluar','reevaluar')));
alter table public.acsa_xr_results add column scene_checked boolean not null default false,
 add column exchanges integer not null default 0 check(exchanges between 0 and 100),
 add column assessment jsonb;
create function acsa_internal.xr_assess_v1() returns trigger language plpgsql security invoker set search_path='' as $$
declare
 c public.acsa_xr_scenarios%rowtype;
 a text[]:=new.recorded_actions;
 focus text; idx int; initial_pos int:=array_position(a,'evaluar');
 coverage numeric; flags text[]:='{}'; points int[]:='{}'; score int:=0;
 ratios numeric[]; j int;
begin
 select * into strict c from public.acsa_xr_scenarios where id=new.scenario_id and status='published';
 if array_position(a,null) is not null or array_ndims(a)>1 or coalesce(array_lower(a,1),1)<>1 then raise exception 'Invalid action list'; end if;
 focus:=coalesce(c.priority_action,(select k from unnest(c.expected_actions) k where k not in ('evaluar','reevaluar') limit 1),'evaluar');
 idx:=array_position(a,focus);
 select coalesce(avg((k=any(a))::int),0) into coverage from (select distinct unnest(c.expected_actions) k) e;
 if not new.scene_checked then flags:=array_append(flags,'Escena sin confirmar'); end if;
 if initial_pos is null then flags:=array_append(flags,'Falta evaluación inicial'); end if;
 if idx is null then flags:=array_append(flags,'Prioridad omitida: '||focus); end if;
 if c.xr_model='aed' and not ('defib_on'=any(a)) then flags:=array_append(flags,'Falta autocomprobación virtual del DEA'); coverage:=coverage*0.5; end if;
 ratios:=array[new.scene_checked::int,(initial_pos is not null)::int,
 (idx is not null and initial_pos is not null and idx>=initial_pos)::int,
 coverage,coalesce((array_position(a,'reevaluar',coalesce(idx,0)+1) is not null and idx is not null)::int,0),
 (new.exchanges>0 or 'recursos'=any(a))::int,(new.reasoned_count>0)::int];
 for j in 1..7 loop
  points:=array_append(points,round(c.weights[j]*ratios[j])::int);
  score:=score+points[j];
 end loop;
 new.assessment:=jsonb_build_object('revision',1,'score',score,'points',points,'weights',c.weights,'critical',flags,'priority',focus,'title',c.title);
 return new;
end $$;
revoke all on function acsa_internal.xr_assess_v1() from public;
create trigger xr_assessment before insert on public.acsa_xr_results for each row execute function acsa_internal.xr_assess_v1();
