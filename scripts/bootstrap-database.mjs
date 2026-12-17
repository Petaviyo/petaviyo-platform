import {writeFile,readFile,access} from 'node:fs/promises';
import {hashAdminPassword} from '../apps/api/dist/admin-auth/admin-password.js';
import {PrismaService} from '../apps/api/dist/prisma/prisma.service.js';
import {AdminAuthService} from '../apps/api/dist/admin-auth/admin-auth.service.js';
const db=new PrismaService();await db.onModuleInit();
try{const admins=await db.client.orm.public.AdminUser.where({role:'ADMIN'}).all();if(!admins.length){const {email,password}=JSON.parse(await readFile('../.admin-bootstrap.json','utf8'));await db.client.orm.public.AdminUser.create({name:'Petaviyo Admin',email,passwordHash:hashAdminPassword(password),role:'ADMIN',isActive:true});console.log('Admin created with the credentials explicitly confirmed by the user.');}
for(const name of ['Makanan','Aksesori','Mainan','Perawatan']){let c=await db.client.orm.public.Category.first({name});if(!c)c=await db.client.orm.public.Category.create({name,description:'Kategori marketplace Petaviyo'});if(!await db.client.orm.public.Subcategory.first({categoryId:c.id,name:'Umum'}))await db.client.orm.public.Subcategory.create({name:'Umum',categoryId:c.id});}console.log('Categories initialized. No product, stock or sales records fabricated.');}finally{await db.onModuleDestroy();}
