-- PostgreSQL exige un commit séparé avant d'utiliser une nouvelle valeur enum.
ALTER TYPE "DocStatus" ADD VALUE IF NOT EXISTS 'ISSUED' AFTER 'DRAFT';
