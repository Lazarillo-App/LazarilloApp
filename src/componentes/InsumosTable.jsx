/* eslint-disable no-empty */
/* eslint-disable no-unused-vars */
// src/componentes/InsumosTable.jsx
import React, { useMemo, useState, useEffect, useCallback, useRef, forwardRef } from "react";
import InsumoAccionesMenu from "./InsumoAccionesMenu";
import InsumoRubroAccionesMenu from "./InsumoRubroAccionesMenu";
import { insumosRubrosList, insumoGroupAddMultipleItems } from "../servicios/apiInsumos";
import VirtualList from "./shared/VirtualList";
import ComprasCell from './ComprasCell';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import RecetaModal from "./RecetaModal";
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Button, Typography, Box, Chip, IconButton,
} from "@mui/material";
import TuneIcon from '@mui/icons-material/Tune';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import { useConfig } from '@/context/ConfigContext';
import UsoInsumoCell from './UsoInsumoCell';
import { esTodoGroup, esDiscontinuadosGroup, esTop20Group, esNuevosInsumos, esARevisarInsumos } from '@/utils/insumoGruposEspeciales';
import { fechaAlta, SIN_AGRUP_PLANA_MAX } from '@/utils/articuloGruposEspeciales';
import { useAccess } from '@/context/AccessContext';
import ListaCelular from '@/componentes/base/ListaCelular';
const fechaCorta = (iso) => { const [y, m, d] = String(iso || '').split('-'); return d ? `${d}/${m}` : ''; };
const fmtCelular = (v, d) => `$ ${Number(v).toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d })}`;
