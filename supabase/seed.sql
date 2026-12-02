insert into public.products (name, cat, price, stock, descr, color, best)
select * from (values
 ('Solitaire Ring','Rings',1450,12,'A classic solitaire set in gold-plated sterling silver with a clear cubic zirconia stone.','#e9d8b8',true),
 ('Twisted Band Ring','Rings',780,20,'A slim twisted band that stacks well with other rings.','#efe6dc',false),
 ('Signet Ring','Rings',1100,9,'A small oval signet ring in polished gold-plated silver.','#e6d3b3',false),
 ('Gold Chain Necklace','Necklaces',1980,8,'A fine rolo chain with a small round pendant. Length 45 cm.','#f1e0c0',true),
 ('Pearl Strand Necklace','Necklaces',2450,5,'Freshwater pearls on a silk thread with a gold clasp. Length 42 cm.','#efe6dc',false),
 ('Initial Pendant','Necklaces',950,15,'A tiny letter pendant on a delicate chain. Ask for your initial in the order notes.','#e9d8b8',false),
 ('Twist Bangle','Bracelets',1250,10,'An open bangle with a twist pattern. Fits most wrists.','#e6d3b3',true),
 ('Tennis Bracelet','Bracelets',2300,6,'A line of small clear stones set in sterling silver, 17 cm.','#f1e0c0',false),
 ('Charm Chain Bracelet','Bracelets',690,18,'A light chain bracelet with one heart charm.','#efe6dc',false),
 ('Pearl Drop Earrings','Earrings',890,14,'A single freshwater pearl hanging from a gold-plated hook.','#efe6dc',true),
 ('Gold Hoop Earrings','Earrings',720,25,'Medium everyday hoops, 25 mm.','#e9d8b8',false),
 ('Crystal Stud Earrings','Earrings',540,30,'Small round studs with a bright crystal center.','#f1e0c0',false)
) as v(name,cat,price,stock,descr,color,best)
where not exists (select 1 from public.products);

-- demo admin account (change the password after the presentation)
do $$
declare uid uuid := gen_random_uuid();
begin
  if not exists (select 1 from auth.users where email = 'admin@aurelia.com') then
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new)
    values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', 'admin@aurelia.com', crypt('admin123', gen_salt('bf')), now(),
            '{"provider":"email","providers":["email"]}', '{"name":"Admin"}', now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), uid, uid::text, jsonb_build_object('sub', uid::text, 'email', 'admin@aurelia.com'), 'email', now(), now(), now());
  end if;
  update public.profiles set role = 'admin', name = 'Admin' where id = (select id from auth.users where email = 'admin@aurelia.com');
end $$;
