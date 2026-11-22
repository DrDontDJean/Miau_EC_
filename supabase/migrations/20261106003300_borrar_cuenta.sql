-- Autoservicio: un usuario borra su propia cuenta (fase 2 de cuentas).
--
-- Vercel solo tiene la clave publicable de Supabase, nunca `service_role`, así que la web no puede llamar a la API
-- de administración de Auth para borrar un usuario. En su lugar, esta función hace el DELETE sobre auth.users con
-- los permisos de quien la crea (una migración corre con un rol que sí puede), después de comprobar que quien llama
-- es ese mismo usuario. El borrado de auth.users arrastra, por el ON DELETE CASCADE de la migración 3200, la fila de
-- public.perfil; eso dispara perfil_conserva_admin, que impide que el último administrador se borre a sí mismo.
create function public.eliminar_mi_cuenta() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Debe iniciar sesión.' using errcode = 'DA401';
  end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.eliminar_mi_cuenta() from public, anon;
grant execute on function public.eliminar_mi_cuenta() to authenticated;
